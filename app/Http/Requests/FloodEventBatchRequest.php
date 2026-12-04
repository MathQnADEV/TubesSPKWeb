<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Input manual beberapa kejadian banjir sekaligus (modal input data).
 * Setiap baris memakai aturan yang sama dengan FloodEventRequest.
 */
class FloodEventBatchRequest extends FormRequest
{
    /**
     * Batas baris dalam sekali simpan.
     */
    public const MAX_ROWS = 100;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $rules = ['rows' => ['required', 'array', 'min:1', 'max:'.self::MAX_ROWS]];

        foreach (FloodEventRequest::eventRules() as $field => $fieldRules) {
            $rules["rows.*.{$field}"] = $fieldRules;
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'rows.required' => 'Isi minimal satu baris kejadian banjir.',
            'rows.max' => 'Maksimal '.self::MAX_ROWS.' baris dalam sekali simpan.',
            ...FloodEventRequest::eventMessages('rows.*.'),
        ];
    }

    /**
     * Semua baris, siap disimpan.
     *
     * @return list<array<string, mixed>>
     */
    public function eventsAttributes(): array
    {
        /** @var list<array<string, mixed>> $rows */
        $rows = $this->validated('rows');

        return array_map(fn (array $row) => FloodEventRequest::toEventAttributes($row), $rows);
    }
}
