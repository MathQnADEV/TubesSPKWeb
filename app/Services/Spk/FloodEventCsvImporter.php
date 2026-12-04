<?php

namespace App\Services\Spk;

use App\Models\FloodEvent;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Mengimpor data kejadian banjir (format CSV BNPB/DIBI) ke tabel flood_events.
 *
 * Kolom yang dibaca (berdasarkan nama header, urutan bebas):
 * Tanggal Kejadian, Tahun, Kabupaten, Lokasi, Meninggal, Hilang, Terluka,
 * Rumah Rusak, Rumah Terendam, Fasum Rusak, Curah_Hujan_mm,
 * Jumlah_Penduduk_2025_Ribu_Jiwa.
 */
class FloodEventCsvImporter
{
    /**
     * Pemetaan kolom tabel => kata kunci header CSV (huruf kecil, tanpa spasi/underscore).
     *
     * @var array<string, list<string>>
     */
    private const COLUMN_KEYWORDS = [
        'kode_identitas' => ['kodeidentitas'],
        'tanggal_kejadian' => ['tanggalkejadian', 'tanggal'],
        'tahun' => ['tahun'],
        'kejadian' => ['kejadian'],
        'provinsi' => ['provinsi'],
        'kabupaten' => ['kabupaten', 'kabkota', 'daerah'],
        'lokasi' => ['lokasi'],
        'penyebab' => ['penyebab'],
        'meninggal' => ['meninggal'],
        'hilang' => ['hilang'],
        'terluka' => ['terluka'],
        'rumah_rusak' => ['rumahrusak'],
        'rumah_terendam' => ['rumahterendam', 'terendam'],
        'fasum_rusak' => ['fasumrusak', 'fasum'],
        'curah_hujan_mm' => ['curahhujan'],
        'jumlah_penduduk_ribu' => ['jumlahpenduduk', 'penduduk'],
    ];

    /**
     * Kolom template CSV (terkunci). Sama persis dengan header dataset
     * banjir_sulawesi_selatan_event.csv: gabungan DIBI BNPB, NASA POWER, dan BPS.
     *
     * @var list<string>
     */
    public const TEMPLATE_HEADERS = [
        'Kode Identitas Bencana',
        'Tanggal Kejadian',
        'Tahun',
        'Kejadian',
        'Kabupaten',
        'Provinsi',
        'Lokasi',
        'Penyebab',
        'Meninggal',
        'Hilang',
        'Terluka',
        'Rumah Rusak',
        'Rumah Terendam',
        'Fasum Rusak',
        'Curah_Hujan_mm',
        'Jumlah_Penduduk_2025_Ribu_Jiwa',
    ];

    /**
     * Banyak contoh baris tidak valid yang disebut di ringkasan impor.
     */
    private const INVALID_EXAMPLE_LIMIT = 3;

    public function __construct(private readonly DataEntryPeriod $period) {}

    /**
     * Isi file template CSV: BOM UTF-8 (agar terbaca benar di Excel) + baris header.
     */
    public function templateCsv(): string
    {
        return "\xEF\xBB\xBF".implode(',', self::TEMPLATE_HEADERS)."\r\n";
    }

    /**
     * Gabungkan isi CSV ke data yang ada, hanya untuk tahun yang masih terbuka.
     *
     * Baris dicocokkan lewat Kode Identitas Bencana bila ada, selain itu lewat
     * (tahun, tanggal, kabupaten, lokasi). Baris yang cocok diperbarui, sisanya
     * ditambahkan. Baris tahun terkunci dan bertanggal di masa depan dilewati.
     *
     * Kolom file harus sama dengan template (terkunci). Baris dengan kabupaten
     * di luar Sulawesi Selatan, kejadian selain banjir, atau tanggal yang tidak
     * sesuai kolom Tahun dihitung tidak valid dan dilewati.
     *
     * @return array{inserted: int, updated: int, locked: int, locked_years: list<int>, future: int, invalid: int, invalid_examples: list<string>}
     */
    public function mergeFrom(string $path): array
    {
        $records = $this->readRecords($path, strict: true);
        $today = now()->toDateString();
        $summary = ['inserted' => 0, 'updated' => 0, 'locked' => 0, 'locked_years' => [], 'future' => 0, 'invalid' => 0, 'invalid_examples' => []];

        DB::transaction(function () use ($records, $today, &$summary) {
            foreach ($records as $record) {
                $row = $record['row'];
                $problem = $this->rowProblem($record);

                if ($problem !== null) {
                    $summary['invalid']++;

                    if (count($summary['invalid_examples']) < self::INVALID_EXAMPLE_LIMIT) {
                        $summary['invalid_examples'][] = "baris {$record['line']}: {$problem}";
                    }

                    continue;
                }

                if (! $this->period->isEditable($row['tahun'])) {
                    $summary['locked']++;
                    $summary['locked_years'][$row['tahun']] = $row['tahun'];

                    continue;
                }

                if ($row['tanggal_kejadian'] !== null && $row['tanggal_kejadian'] > $today) {
                    $summary['future']++;

                    continue;
                }

                $existing = $this->findMatching($row);

                if ($existing === null) {
                    FloodEvent::query()->insert($row);
                    $summary['inserted']++;
                } else {
                    $existing->update(collect($row)->except(['created_at', 'updated_at'])->all());
                    $summary['updated']++;
                }
            }
        });

        $summary['locked_years'] = array_values($summary['locked_years']);
        sort($summary['locked_years']);

        return $summary;
    }

    /**
     * Alasan baris tidak boleh digabung, atau null bila baris valid.
     *
     * @param  array{line: int, kejadian: string|null, provinsi: string|null, row: array<string, mixed>}  $record
     */
    private function rowProblem(array $record): ?string
    {
        $row = $record['row'];

        if (! array_key_exists($row['kabupaten'], config('spk.regions'))) {
            return "kabupaten/kota \"{$row['kabupaten']}\" tidak dikenal di Sulawesi Selatan";
        }

        if ($record['kejadian'] !== null && ! str_contains(mb_strtoupper($record['kejadian']), 'BANJIR')) {
            return "kejadian \"{$record['kejadian']}\" bukan banjir";
        }

        if ($record['provinsi'] !== null && mb_strtolower($record['provinsi']) !== 'sulawesi selatan') {
            return "provinsi \"{$record['provinsi']}\" bukan Sulawesi Selatan";
        }

        if ($row['tanggal_kejadian'] === null) {
            return 'tanggal kejadian kosong atau formatnya tidak dikenali';
        }

        if ((int) substr((string) $row['tanggal_kejadian'], 0, 4) !== $row['tahun']) {
            return "tahun {$row['tahun']} tidak sesuai tanggal {$row['tanggal_kejadian']}";
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function findMatching(array $row): ?FloodEvent
    {
        $query = FloodEvent::query()->where('tahun', $row['tahun']);

        if ($row['kode_identitas'] !== null) {
            return $query->where('kode_identitas', $row['kode_identitas'])->first();
        }

        $query->where('kabupaten', $row['kabupaten']);

        $row['tanggal_kejadian'] === null
            ? $query->whereNull('tanggal_kejadian')
            : $query->whereDate('tanggal_kejadian', $row['tanggal_kejadian']);

        $row['lokasi'] === null
            ? $query->whereNull('lokasi')
            : $query->where('lokasi', $row['lokasi']);

        return $query->first();
    }

    /**
     * Ganti seluruh isi tabel dengan isi file CSV. Mengembalikan jumlah baris.
     */
    public function replaceAllFrom(string $path): int
    {
        $rows = $this->parse($path);

        DB::transaction(function () use ($rows) {
            FloodEvent::query()->delete();

            foreach (array_chunk($rows, 200) as $chunk) {
                FloodEvent::query()->insert($chunk);
            }
        });

        return count($rows);
    }

    /**
     * Baca baris data CSV (format longgar, tanpa pemeriksaan header template).
     *
     * @return list<array<string, mixed>>
     */
    public function parse(string $path): array
    {
        return array_column($this->readRecords($path, strict: false), 'row');
    }

    /**
     * @return list<array{line: int, kejadian: string|null, provinsi: string|null, row: array<string, mixed>}>
     */
    private function readRecords(string $path, bool $strict): array
    {
        $handle = @fopen($path, 'r');

        if ($handle === false) {
            throw new InvalidArgumentException("File CSV tidak dapat dibaca: {$path}");
        }

        $firstLine = (string) fgets($handle);
        $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
        rewind($handle);

        $header = fgetcsv($handle, separator: $delimiter, escape: '\\');

        if (! is_array($header) || $header === [null]) {
            fclose($handle);
            throw new InvalidArgumentException('File CSV kosong.');
        }

        if ($strict) {
            try {
                $this->assertTemplateHeader($header);
            } catch (InvalidArgumentException $exception) {
                fclose($handle);

                throw $exception;
            }
        }

        $columnIndex = $this->mapHeader($header);

        foreach (['tahun', 'kabupaten'] as $required) {
            if (! isset($columnIndex[$required])) {
                fclose($handle);
                throw new InvalidArgumentException("Kolom wajib \"{$required}\" tidak ditemukan pada header CSV.");
            }
        }

        $now = now();
        $records = [];
        $lineNumber = 1;

        while (($line = fgetcsv($handle, separator: $delimiter, escape: '\\')) !== false) {
            $lineNumber++;

            if ($line === [null] || trim(implode('', array_map('strval', $line))) === '') {
                continue;
            }

            $value = fn (string $column): ?string => isset($columnIndex[$column])
                ? $this->clean($line[$columnIndex[$column]] ?? null)
                : null;

            $kabupaten = $value('kabupaten');
            $tahun = $this->toInt($value('tahun'));

            if ($kabupaten === null || $tahun === null) {
                continue;
            }

            $records[] = [
                'line' => $lineNumber,
                'kejadian' => $value('kejadian'),
                'provinsi' => $value('provinsi'),
                'row' => [
                    'kode_identitas' => $value('kode_identitas'),
                    'tanggal_kejadian' => $this->toDate($value('tanggal_kejadian')),
                    'tahun' => $tahun,
                    'kabupaten' => $kabupaten,
                    'lokasi' => $value('lokasi'),
                    'penyebab' => $this->cleanCause($value('penyebab')),
                    'meninggal' => $this->toInt($value('meninggal')),
                    'hilang' => $this->toInt($value('hilang')),
                    'terluka' => $this->toInt($value('terluka')),
                    'rumah_rusak' => $this->toInt($value('rumah_rusak')),
                    'rumah_terendam' => $this->toInt($value('rumah_terendam')),
                    'fasum_rusak' => $this->toInt($value('fasum_rusak')),
                    'curah_hujan_mm' => $this->toFloat($value('curah_hujan_mm')),
                    'jumlah_penduduk_ribu' => $this->toFloat($value('jumlah_penduduk_ribu'))
                        ?? $this->bpsPopulation($kabupaten),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ];
        }

        fclose($handle);

        if ($records === []) {
            throw new InvalidArgumentException('Tidak ada baris data kejadian banjir yang valid pada file.');
        }

        return $records;
    }

    /**
     * Pastikan kolom file sama dengan template (urutan boleh berbeda, huruf
     * besar/kecil dan spasi/garis bawah diabaikan). Kolom kriteria terkunci.
     *
     * @param  array<int, string|null>  $header
     */
    private function assertTemplateHeader(array $header): void
    {
        $given = array_values(array_filter(array_map(fn ($name) => $this->normalizeHeader((string) $name), $header)));
        $expected = array_map(fn (string $name) => $this->normalizeHeader($name), self::TEMPLATE_HEADERS);

        $missing = [];
        foreach (self::TEMPLATE_HEADERS as $index => $name) {
            if (! in_array($expected[$index], $given, true)) {
                $missing[] = $name;
            }
        }

        $extra = [];
        foreach ($header as $name) {
            $normalized = $this->normalizeHeader((string) $name);

            if ($normalized !== '' && ! in_array($normalized, $expected, true)) {
                $extra[] = trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $name));
            }
        }

        if ($missing === [] && $extra === []) {
            return;
        }

        $parts = [];
        if ($missing !== []) {
            $parts[] = 'kolom hilang: '.implode(', ', $missing);
        }
        if ($extra !== []) {
            $parts[] = 'kolom tidak dikenal: '.implode(', ', $extra);
        }

        throw new InvalidArgumentException('Kolom CSV harus sama dengan template ('.implode('; ', $parts).'). Unduh template CSV lalu isi tanpa mengubah header.');
    }

    private function normalizeHeader(string $name): string
    {
        return (string) preg_replace('/[^a-z0-9]/', '', strtolower((string) preg_replace('/^\xEF\xBB\xBF/', '', $name)));
    }

    /**
     * @param  array<int, string|null>  $header
     * @return array<string, int>
     */
    private function mapHeader(array $header): array
    {
        $normalized = array_map(fn ($name) => $this->normalizeHeader((string) $name), $header);

        $map = [];

        foreach (self::COLUMN_KEYWORDS as $column => $keywords) {
            foreach ($keywords as $keyword) {
                foreach ($normalized as $index => $name) {
                    if (in_array($index, $map, true)) {
                        continue;
                    }

                    if ($name !== '' && str_starts_with($name, $keyword)) {
                        $map[$column] = $index;

                        continue 3;
                    }
                }
            }
        }

        return $map;
    }

    /**
     * Jumlah penduduk 2025 (ribu jiwa) menurut BPS untuk kabupaten/kota.
     */
    public function bpsPopulation(string $kabupaten): ?float
    {
        $population = config('spk.population')[$kabupaten] ?? null;

        return $population === null ? null : (float) $population;
    }

    /**
     * Rapikan teks penyebab DIBI: buang penanda butir (●, -, *) dan spasi berlebih.
     */
    private function cleanCause(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) preg_replace(['/^[\s\x{25CF}\x{2022}*\-]+/u', '/\s+/u'], ['', ' '], $value));

        return $value === '' ? null : $value;
    }

    private function clean(?string $value): ?string
    {
        $value = $value === null ? null : trim($value);

        return $value === '' ? null : $value;
    }

    private function toInt(?string $value): ?int
    {
        $float = $this->toFloat($value);

        return $float === null ? null : (int) round($float);
    }

    private function toFloat(?string $value): ?float
    {
        if ($value === null) {
            return null;
        }

        $value = str_replace(',', '.', $value);

        return is_numeric($value) ? (float) $value : null;
    }

    private function toDate(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        foreach (['n/j/Y', 'Y-m-d', 'd/m/Y', 'd-m-Y'] as $format) {
            try {
                $date = Carbon::createFromFormat('!'.$format, $value);

                if ($date !== null && $date->format($format) === $value) {
                    return $date->toDateString();
                }
            } catch (\Throwable) {
                // coba format berikutnya
            }
        }

        return null;
    }
}
