import { Link } from '@inertiajs/react';
import { ArrowUpRight, Lock, Pause, Play, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import type {
    LeafletLayerGroup,
    LeafletMap,
    LeafletPath,
    LeafletStatic,
    PathStyle,
} from '@/lib/leaflet';
import { loadLeaflet } from '@/lib/leaflet';
import { GEO_ATTRIBUTION, loadSulselGeo } from '@/lib/sulsel-geo';
import {
    CATEGORY_STYLES,
    escapeHtml,
    fixed,
    formatNumber,
    shortRegionName,
} from '@/lib/spk';
import { calculation, dashboard as priorityDashboard } from '@/routes/spk';
import type { Category, LandingRegion } from '@/types/spk';

type Weight = { code: string; name: string; weight: number };

const STEPS = [
    {
        label: 'Data kejadian',
        hint: 'Warna makin pekat = makin banyak kejadian banjir (DIBI BNPB).',
    },
    {
        label: 'Bobot AHP',
        hint: 'Seberapa penting tiap kriteria, dari matriks perbandingan berpasangan.',
    },
    {
        label: 'Peringkat TOPSIS',
        hint: 'Label = peringkat dan nilai preferensi Vi tiap wilayah.',
    },
    {
        label: 'Peta prioritas',
        hint: 'Warna = kategori prioritas mitigasi: Tinggi, Sedang, Rendah.',
    },
] as const;

const STEP_MS = 4800;
const OVERVIEW: [number, number] = [-4.05, 120.15];
const NEUTRAL = '#38bdf8';
const FILTERS: ('ALL' | Category)[] = ['ALL', 'Tinggi', 'Sedang', 'Rendah'];
const CRITERIA_SHORT = ['Kejadian', 'Rumah', 'Fasum', 'Hujan', 'Penduduk'];

/** Gaya poligon wilayah untuk tiap tahap tur. */
function polygonStyle(
    region: LandingRegion | null,
    step: number,
    isSelected: boolean,
    maxEvents: number,
): PathStyle {
    if (!region) {
        return {
            color: '#ffffff',
            weight: 1,
            opacity: 0.45,
            fillColor: '#94a3b8',
            fillOpacity: 0.06,
        };
    }

    let fillColor = '#60a5fa';
    let fillOpacity = 0.3;

    if (step === 0) {
        fillColor = NEUTRAL;
        fillOpacity = 0.15 + 0.6 * (region.values[0] / Math.max(maxEvents, 1));
    } else if (step === 2) {
        fillColor = CATEGORY_STYLES[region.category].hex;
        fillOpacity = 0.18 + 0.6 * region.preference;
    } else if (step === 3) {
        fillColor = CATEGORY_STYLES[region.category].hex;
        fillOpacity = 0.55;
    }

    return {
        color: '#ffffff',
        weight: isSelected ? 3.5 : 1.2,
        opacity: isSelected ? 1 : 0.85,
        fillColor,
        fillOpacity: Math.min(fillOpacity + (isSelected ? 0.15 : 0), 0.85),
    };
}

function markerLabel(region: LandingRegion, step: number): string {
    const name = shortRegionName(region.name);

    switch (step) {
        case 0:
            return `${name} · ${region.values[0]} kejadian`;
        case 2:
            return `#${region.rank} · Vi ${region.preference.toFixed(3)}`;
        case 3:
            return `${name} · ${region.category}`;
        default:
            return name;
    }
}

/**
 * Demo peta interaktif untuk hero halaman pembuka: area kabupaten/kota yang
 * bisa diklik, pencarian, filter kategori, dan tur otomatis tahap AHP-TOPSIS.
 */
export function HeroPriorityMap({
    year,
    regions,
    weights,
    cr,
}: {
    year: number;
    regions: LandingRegion[];
    weights: Weight[];
    cr: number;
}) {
    const mapElement = useRef<HTMLDivElement>(null);
    const mapRef = useRef<LeafletMap | null>(null);
    const groupRef = useRef<LeafletGroupRef>(null);
    const polygonsRef = useRef<Map<string, LeafletPath>>(new Map());
    const styleRef = useRef<(name: string) => PathStyle>(() => ({}));
    const [polygonsReady, setPolygonsReady] = useState(false);
    const [leaflet, setLeaflet] = useState<LeafletStatic | null>(null);
    const [step, setStep] = useState(0);
    const [cycle, setCycle] = useState(0);
    const [selectedName, setSelectedName] = useState<string | null>(null);
    const [autoplay, setAutoplay] = useState(true);
    const [filter, setFilter] = useState<'ALL' | Category>('ALL');
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [host, setHost] = useState('tubesspkweb.test');

    const byRank = useMemo(
        () => [...regions].sort((a, b) => a.rank - b.rank),
        [regions],
    );
    const mostEvents = useMemo(
        () => [...regions].sort((a, b) => b.values[0] - a.values[0]),
        [regions],
    );
    const selected =
        regions.find((region) => region.name === selectedName) ?? null;
    const visible = regions.filter(
        (region) =>
            region.lat !== null &&
            region.lng !== null &&
            (filter === 'ALL' || region.category === filter),
    );
    const maxEvents = mostEvents[0]?.values[0] ?? 1;

    // Gaya terbaru tiap wilayah, dipakai poligon (juga saat hover selesai).
    styleRef.current = (name: string) => {
        const region = visible.find((item) => item.name === name) ?? null;

        return polygonStyle(region, step, name === selectedName, maxEvents);
    };
    const suggestions = query.trim()
        ? regions
              .filter((region) =>
                  region.name
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
              )
              .slice(0, 5)
        : [];

    // Wilayah yang diberi label (agar peta tidak penuh tulisan).
    const labelled = useMemo(() => {
        const source = step === 0 ? mostEvents : byRank;

        return new Set(step === 1 ? [] : source.slice(0, 5).map((r) => r.name));
    }, [step, mostEvents, byRank]);

    const flyTo = (region: LandingRegion | null) => {
        const map = mapRef.current;

        if (!map) {
            return;
        }

        if (region && region.lat !== null && region.lng !== null) {
            map.flyTo([region.lat, region.lng], 8, { duration: 1.1 });
        } else {
            map.flyTo(OVERVIEW, 7, { duration: 1.1 });
        }
    };

    const selectRegion = (region: LandingRegion | null) => {
        setAutoplay(false);
        setSelectedName(region?.name ?? null);
        setSearchOpen(false);
        flyTo(region);
    };
    const regionsRef = useRef(regions);
    const selectRef = useRef(selectRegion);
    regionsRef.current = visible;
    selectRef.current = selectRegion;

    // Muat Leaflet + peta satelit sekali.
    useEffect(() => {
        let cancelled = false;
        setHost(window.location.host);

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setAutoplay(false);
        }

        loadLeaflet()
            .then((L) => {
                if (cancelled || !mapElement.current || mapRef.current) {
                    return;
                }

                const isTouch = window.matchMedia('(pointer: coarse)').matches;
                const map = L.map(mapElement.current, {
                    center: OVERVIEW,
                    zoom: 7,
                    zoomControl: false,
                    scrollWheelZoom: false,
                    dragging: !isTouch,
                    minZoom: 6,
                    maxZoom: 12,
                });

                L.tileLayer(
                    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                    { attribution: 'Tiles &copy; Esri', maxZoom: 18 },
                ).addTo(map);
                L.tileLayer(
                    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
                    { attribution: GEO_ATTRIBUTION, maxZoom: 18 },
                ).addTo(map);
                L.control.zoom({ position: 'bottomright' }).addTo(map);

                mapRef.current = map;
                setLeaflet(L);

                loadSulselGeo()
                    .then((geo) => {
                        if (cancelled || mapRef.current !== map) {
                            return;
                        }

                        geo.features.forEach((feature) => {
                            const name = feature.properties.name;
                            const layer = L.geoJSON(feature, {
                                style: styleRef.current(name),
                            })
                                .on('click', () => {
                                    const region = regionsRef.current.find(
                                        (item) => item.name === name,
                                    );

                                    if (region) {
                                        selectRef.current(region);
                                    }
                                })
                                .on('mouseover', () => {
                                    if (
                                        regionsRef.current.some(
                                            (item) => item.name === name,
                                        )
                                    ) {
                                        layer.setStyle({
                                            weight: 3,
                                            opacity: 1,
                                        });
                                    }
                                })
                                .on('mouseout', () =>
                                    layer.setStyle(styleRef.current(name)),
                                );

                            layer.addTo(map);
                            polygonsRef.current.set(name, layer);
                        });

                        // Label di atas poligon.
                        groupRef.current = L.layerGroup().addTo(map);
                        setPolygonsReady(true);
                    })
                    .catch(() => undefined);
                window.setTimeout(() => map.invalidateSize(), 150);
            })
            .catch(() => undefined);

        return () => {
            cancelled = true;
            mapRef.current?.remove();
            mapRef.current = null;
            groupRef.current = null;
            polygonsRef.current.clear();
        };
    }, []);

    // Perbarui warna poligon dan label setiap kali tahap, filter, atau pilihan berubah.
    useEffect(() => {
        const group = groupRef.current;

        if (!leaflet || !group || !polygonsReady) {
            return;
        }

        polygonsRef.current.forEach((layer, name) => {
            layer.setStyle(styleRef.current(name));
        });
        polygonsRef.current.get(selectedName ?? '')?.bringToFront();

        group.clearLayers();

        visible.forEach((region) => {
            const isSelected = region.name === selectedName;

            if (!isSelected && !labelled.has(region.name)) {
                return;
            }

            const color =
                step < 2 ? NEUTRAL : CATEGORY_STYLES[region.category].hex;
            const icon = leaflet.divIcon({
                className: 'hpm-icon',
                iconSize: [0, 0],
                iconAnchor: [0, 0],
                html: `<div class="hpm-tag" style="--c:${color}">
                    ${isSelected ? '<span class="hpm-dot"></span>' : ''}
                    <span class="hpm-label${isSelected ? ' is-selected' : ''}">${escapeHtml(markerLabel(region, step))}</span>
                </div>`,
            });

            leaflet
                .marker([region.lat as number, region.lng as number], { icon })
                .on('click', () => selectRegion(region))
                .addTo(group);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [leaflet, polygonsReady, step, filter, selectedName, labelled]);

    // Tur otomatis: ganti tahap tiap STEP_MS dan sorot wilayah yang relevan.
    useEffect(() => {
        if (!autoplay || !leaflet) {
            return;
        }

        const featured =
            step === 0
                ? mostEvents[cycle % 3]
                : step === 1
                  ? null
                  : byRank[(cycle + (step === 3 ? 1 : 0)) % 3];

        setSelectedName(featured?.name ?? null);
        flyTo(featured ?? null);

        const id = window.setTimeout(() => {
            setStep((current) => {
                const next = (current + 1) % STEPS.length;

                if (next === 0) {
                    setCycle((value) => value + 1);
                }

                return next;
            });
        }, STEP_MS);

        return () => window.clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoplay, leaflet, step, cycle]);

    const chooseStep = (index: number) => {
        setAutoplay(false);
        setStep(index);
    };

    return (
        <div className="rounded-[28px] border border-slate-200 bg-slate-100/70 p-2 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.45)] sm:p-3">
            <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-white">
                {/* Bilah jendela */}
                <div className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
                    <AppLogoIcon className="h-6 w-6 shrink-0" />
                    <div className="mx-auto flex min-w-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[11px] text-slate-600">
                        <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">
                            {host}/prioritas?tahun={year}
                        </span>
                    </div>
                    <div className="hidden shrink-0 items-center gap-2 sm:flex">
                        <Link
                            href={calculation.url({ query: { tahun: year } })}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 font-mono text-[11px] font-semibold text-white hover:bg-blue-700"
                        >
                            Lihat perhitungan
                        </Link>
                        <Link
                            href={priorityDashboard.url({
                                query: { tahun: year },
                            })}
                            className="flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                        >
                            Buka peta
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </div>

                {/* Peta */}
                <div className="relative h-[540px] bg-slate-800 sm:h-[560px]">
                    <div
                        ref={mapElement}
                        className="hpm-map absolute inset-0"
                    />

                    {/* Bilah alat: cari + filter kategori */}
                    <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex flex-wrap items-start gap-2">
                        <div className="pointer-events-auto relative w-full sm:w-64">
                            <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-lg ring-1 ring-black/5">
                                <input
                                    value={query}
                                    onChange={(event) => {
                                        setQuery(event.target.value);
                                        setSearchOpen(true);
                                    }}
                                    onFocus={() => setSearchOpen(true)}
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === 'Enter' &&
                                            suggestions[0]
                                        ) {
                                            selectRegion(suggestions[0]);
                                        }
                                    }}
                                    placeholder="Cari kabupaten/kota"
                                    aria-label="Cari kabupaten/kota"
                                    className="min-w-0 flex-1 bg-transparent text-base text-slate-800 placeholder-slate-400 outline-none sm:text-sm"
                                />
                                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                            </div>
                            {searchOpen && suggestions.length > 0 && (
                                <ul className="absolute inset-x-0 top-full mt-1.5 overflow-hidden rounded-xl bg-white text-sm shadow-xl ring-1 ring-black/5">
                                    {suggestions.map((region) => (
                                        <li key={region.name}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    selectRegion(region)
                                                }
                                                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                                            >
                                                <span className="truncate">
                                                    {region.name}
                                                </span>
                                                <span className="shrink-0 text-[11px] font-semibold text-slate-400">
                                                    #{region.rank}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div className="pointer-events-auto hidden items-center gap-1 rounded-xl bg-white p-1 shadow-lg ring-1 ring-black/5 sm:flex">
                            {FILTERS.map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => {
                                        setAutoplay(false);
                                        setFilter(value);
                                    }}
                                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                        filter === value
                                            ? 'bg-blue-600 text-white'
                                            : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                    {value !== 'ALL' && (
                                        <span
                                            className="h-2 w-2 rounded-full"
                                            style={{
                                                background:
                                                    CATEGORY_STYLES[value].hex,
                                            }}
                                        />
                                    )}
                                    {value === 'ALL' ? 'Semua' : value}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Kartu info */}
                    <div className="absolute inset-x-3 bottom-3 z-[500] max-h-[46%] overflow-y-auto rounded-2xl bg-white p-3.5 shadow-2xl ring-1 ring-black/5 sm:inset-x-auto sm:top-[4.25rem] sm:bottom-auto sm:left-3 sm:max-h-none sm:w-[300px] sm:p-4">
                        {selected ? (
                            <RegionCard
                                region={selected}
                                step={step}
                                total={regions.length}
                                year={year}
                                weights={weights}
                                onClose={() => selectRegion(null)}
                            />
                        ) : (
                            <OverviewCard
                                step={step}
                                year={year}
                                count={regions.length}
                                weights={weights}
                                cr={cr}
                            />
                        )}
                    </div>

                    {step >= 2 && (
                        <div className="absolute top-3 right-3 z-[500] hidden items-center gap-3 rounded-xl bg-white/95 px-3 py-2 text-[11px] font-semibold text-slate-700 shadow-lg ring-1 ring-black/5 lg:flex">
                            {(['Tinggi', 'Sedang', 'Rendah'] as Category[]).map(
                                (category) => (
                                    <span
                                        key={category}
                                        className="flex items-center gap-1.5"
                                    >
                                        <span
                                            className="h-2.5 w-2.5 rounded-full"
                                            style={{
                                                background:
                                                    CATEGORY_STYLES[category]
                                                        .hex,
                                            }}
                                        />
                                        {category}
                                    </span>
                                ),
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Tab tahapan */}
            <div className="mt-3 flex items-center justify-center gap-2">
                <div className="custom-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-slate-200 bg-white p-1 shadow-sm">
                    {STEPS.map((item, index) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => chooseStep(index)}
                            className={`relative shrink-0 cursor-pointer overflow-hidden rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-4 ${
                                step === index
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {index + 1}. {item.label}
                            {step === index && autoplay && (
                                <span
                                    key={`${index}-${cycle}`}
                                    className="hpm-progress absolute bottom-0 left-0 h-[3px] bg-white/70"
                                    style={{
                                        animationDuration: `${STEP_MS}ms`,
                                    }}
                                />
                            )}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => setAutoplay((value) => !value)}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-900"
                    aria-label={
                        autoplay ? 'Jeda tur otomatis' : 'Putar tur otomatis'
                    }
                    title={
                        autoplay ? 'Jeda tur otomatis' : 'Putar tur otomatis'
                    }
                >
                    {autoplay ? (
                        <Pause className="h-4 w-4" />
                    ) : (
                        <Play className="h-4 w-4" />
                    )}
                </button>
            </div>
            <p className="mt-2 text-center text-xs text-slate-500">
                {STEPS[step].hint}
            </p>
        </div>
    );
}

type LeafletGroupRef = LeafletLayerGroup | null;

function CategoryBadge({ category }: { category: Category }) {
    const tone: Record<Category, string> = {
        Tinggi: 'bg-rose-50 text-rose-700 ring-rose-200',
        Sedang: 'bg-orange-50 text-orange-700 ring-orange-200',
        Rendah: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    };

    return (
        <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${tone[category]}`}
        >
            Prioritas {category}
        </span>
    );
}

function WeightBars({
    weights,
    values,
}: {
    weights: Weight[];
    values?: number[];
}) {
    const max = Math.max(
        ...(values ?? weights.map((weight) => weight.weight)),
        0.0001,
    );

    return (
        <ul className="space-y-1.5">
            {weights.map((weight, index) => {
                const value = values ? values[index] : weight.weight;

                return (
                    <li key={weight.code} className="text-[11px]">
                        <div className="flex justify-between gap-2 text-slate-600">
                            <span>
                                <strong className="text-slate-900">
                                    {weight.code}
                                </strong>{' '}
                                {weight.name}
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums">
                                {fixed(value)}
                            </span>
                        </div>
                        <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-blue-500 transition-[width] duration-500"
                                style={{ width: `${(value / max) * 100}%` }}
                            />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

function OverviewCard({
    step,
    year,
    count,
    weights,
    cr,
}: {
    step: number;
    year: number;
    count: number;
    weights: Weight[];
    cr: number;
}) {
    return (
        <div>
            <div className="text-sm font-bold text-slate-900">
                Sulawesi Selatan | Prioritas Mitigasi Banjir {year}
            </div>
            {step === 1 ? (
                <>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Bobot kriteria hasil AHP. CR = {fixed(cr)}, konsisten
                        karena ≤ 0,1.
                    </p>
                    <div className="mt-3">
                        <WeightBars weights={weights} />
                    </div>
                </>
            ) : (
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {count} kabupaten/kota mengalami banjir pada {year}. Klik
                    salah satu area di peta untuk melihat data dan alasan
                    prioritasnya.
                </p>
            )}
            <Link
                href={priorityDashboard.url({ query: { tahun: year } })}
                className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
                Buka peta lengkap
                <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
        </div>
    );
}

function RegionCard({
    region,
    step,
    total,
    year,
    weights,
    onClose,
}: {
    region: LandingRegion;
    step: number;
    total: number;
    year: number;
    weights: Weight[];
    onClose: () => void;
}) {
    const rainfall = region.missing.includes('C4')
        ? 'n/a'
        : `${formatNumber(region.values[3], 2)} mm`;

    return (
        <div>
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <CategoryBadge category={region.category} />
                    <div className="mt-1.5 truncate text-base font-bold text-slate-900">
                        {region.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                        Peringkat #{region.rank} dari {total} • Vi{' '}
                        <strong className="text-slate-800">
                            {fixed(region.preference)}
                        </strong>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Tutup detail wilayah"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {step === 0 && (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                    {[
                        ['Kejadian', `${region.values[0]} kali`],
                        ['Rumah terendam', formatNumber(region.values[1])],
                        ['Fasum rusak', formatNumber(region.values[2])],
                        ['Curah hujan', rainfall],
                    ].map(([label, value]) => (
                        <div
                            key={label}
                            className="rounded-lg bg-slate-50 px-2.5 py-2"
                        >
                            <dt className="text-slate-500">{label}</dt>
                            <dd className="font-bold text-slate-900">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}

            {step === 1 && (
                <div className="mt-3">
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
                        Kontribusi kriteria (y = W × r)
                    </div>
                    <WeightBars
                        weights={weights.map((weight, index) => ({
                            ...weight,
                            name: CRITERIA_SHORT[index] ?? weight.name,
                        }))}
                        values={region.weighted}
                    />
                </div>
            )}

            {step >= 2 && (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    {region.explanation}
                </p>
            )}

            <Link
                href={priorityDashboard.url({ query: { tahun: year } })}
                className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
                Lihat di peta prioritas
                <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
        </div>
    );
}
