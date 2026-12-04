/**
 * Batas administrasi 24 kabupaten/kota Sulawesi Selatan (disederhanakan).
 * Sumber: geoBoundaries IDN ADM2 (BPS, WFP, OCHA ROAP), lisensi CC BY 3.0 IGO.
 */
export type RegionFeature = {
    type: 'Feature';
    properties: { name: string };
    geometry: { type: 'MultiPolygon'; coordinates: number[][][][] };
};

export type RegionCollection = {
    type: 'FeatureCollection';
    attribution: string;
    features: RegionFeature[];
};

export const GEO_ATTRIBUTION = 'Batas wilayah: geoBoundaries (BPS, WFP, OCHA)';

let request: Promise<RegionCollection> | null = null;

export function loadSulselGeo(): Promise<RegionCollection> {
    request ??= fetch('/data/sulsel-kabkota.geojson')
        .then((response) => {
            if (!response.ok) {
                throw new Error('Batas wilayah gagal dimuat.');
            }

            return response.json() as Promise<RegionCollection>;
        })
        .catch((error: unknown) => {
            request = null;

            throw error;
        });

    return request;
}
