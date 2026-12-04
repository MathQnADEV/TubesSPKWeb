/**
 * Memuat Leaflet 1.9.4 dari berkas lokal (public/vendor/leaflet, lisensi BSD-2)
 * agar peta tidak bergantung pada CDN. Hanya tipe yang dipakai aplikasi yang
 * didefinisikan.
 */

export type LatLngTuple = [number, number];

export type LeafletLayer = {
    addTo(target: LeafletMap | LeafletLayerGroup): LeafletLayer;
};

export type LeafletMarker = LeafletLayer & {
    bindPopup(
        html: string,
        options?: {
            maxWidth?: number;
            autoPanPaddingTopLeft?: LatLngTuple;
            autoPanPaddingBottomRight?: LatLngTuple;
        },
    ): LeafletMarker;
    openPopup(): LeafletMarker;
    on(event: 'click', handler: () => void): LeafletMarker;
};

export type PathStyle = {
    color?: string;
    weight?: number;
    opacity?: number;
    fillColor?: string;
    fillOpacity?: number;
    dashArray?: string;
};

export type LeafletPath = LeafletLayer & {
    on(
        event: 'click' | 'mouseover' | 'mouseout',
        handler: () => void,
    ): LeafletPath;
    setStyle(style: PathStyle): LeafletPath;
    bringToFront(): LeafletPath;
    getBounds(): unknown;
};

export type LeafletLayerGroup = {
    addTo(map: LeafletMap): LeafletLayerGroup;
    clearLayers(): LeafletLayerGroup;
};

export type LeafletMap = {
    flyTo(
        center: LatLngTuple,
        zoom: number,
        options?: { duration?: number },
    ): LeafletMap;
    removeLayer(layer: LeafletLayer): LeafletMap;
    invalidateSize(): LeafletMap;
    fitBounds(bounds: unknown, options?: { padding?: LatLngTuple }): LeafletMap;
    remove(): void;
};

export type LeafletStatic = {
    map(
        element: HTMLElement,
        options: {
            center: LatLngTuple;
            zoom: number;
            zoomControl: boolean;
            scrollWheelZoom?: boolean;
            dragging?: boolean;
            attributionControl?: boolean;
            minZoom?: number;
            maxZoom?: number;
        },
    ): LeafletMap;
    tileLayer(
        url: string,
        options: {
            attribution: string;
            maxZoom: number;
            maxNativeZoom?: number;
        },
    ): LeafletLayer;
    layerGroup(): LeafletLayerGroup;
    geoJSON(
        data: unknown,
        options?: { style?: PathStyle; interactive?: boolean },
    ): LeafletPath;
    marker(position: LatLngTuple, options: { icon: unknown }): LeafletMarker;
    divIcon(options: {
        html: string;
        className: string;
        iconSize: LatLngTuple;
        iconAnchor: LatLngTuple;
    }): unknown;
    control: {
        zoom(options: { position: string }): { addTo(map: LeafletMap): void };
    };
};

declare global {
    interface Window {
        L?: LeafletStatic;
    }
}

const CSS_URL = '/vendor/leaflet/leaflet.css';
const JS_URL = '/vendor/leaflet/leaflet.js';

let loader: Promise<LeafletStatic> | null = null;

export function loadLeaflet(): Promise<LeafletStatic> {
    if (window.L) {
        return Promise.resolve(window.L);
    }

    if (loader) {
        return loader;
    }

    loader = new Promise<LeafletStatic>((resolve, reject) => {
        if (!document.querySelector(`link[href="${CSS_URL}"]`)) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = CSS_URL;
            document.head.appendChild(link);
        }

        const script = document.createElement('script');
        script.src = JS_URL;
        script.async = true;
        script.onload = () =>
            window.L
                ? resolve(window.L)
                : reject(new Error('Leaflet gagal dimuat.'));
        script.onerror = () => {
            loader = null;
            reject(new Error('Leaflet gagal dimuat.'));
        };
        document.head.appendChild(script);
    });

    return loader;
}
