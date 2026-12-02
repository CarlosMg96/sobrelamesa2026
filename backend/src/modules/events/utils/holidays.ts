import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";

export interface HolidayItem {
    id: number;
    fecha: string;
    nombre: string;
    tipo: string;
    tipo_accion: string;
    costo_extra: number;
    porcentaje_extra: number;
    forzar_tipo_horario: string | null;
}

/**
 * Calcula la fecha del Domingo de Pascua (YYYY-MM-DD) usando el algoritmo Gregoriano
 * de Meeus/Jones/Butcher (idéntico a App\DiaFeriado::calculateEasterSunday en legacy).
 */
function calculateEasterSunday(year: number): { year: number; month: number; day: number } {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { year, month, day };
}

function formatYmd(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function nthWeekdayOfMonth(year: number, monthIndex0: number, weekday: number, nth: number): string {
    const first = new Date(year, monthIndex0, 1);
    const diff = (weekday - first.getDay() + 7) % 7;
    const day = 1 + diff + (nth - 1) * 7;
    return formatYmd(new Date(year, monthIndex0, day));
}

/**
 * Genera los días feriados oficiales y tradicionales de México para un año dado.
 */
export function getMexicanHolidaysForYear(year: number): Array<{ fecha: string; nombre: string }> {
    const constitucion = nthWeekdayOfMonth(year, 1, 1, 1); // 1er lunes de febrero
    const benitoJuarez = nthWeekdayOfMonth(year, 2, 1, 3); // 3er lunes de marzo
    const revolucion = nthWeekdayOfMonth(year, 10, 1, 3);  // 3er lunes de noviembre

    const easter = calculateEasterSunday(year);
    const easterDate = new Date(easter.year, easter.month - 1, easter.day);
    const juevesSanto = new Date(easterDate);
    juevesSanto.setDate(easterDate.getDate() - 3);
    const viernesSanto = new Date(easterDate);
    viernesSanto.setDate(easterDate.getDate() - 2);

    const list: Array<{ fecha: string; nombre: string }> = [
        { fecha: `${year}-01-01`, nombre: 'Año Nuevo' },
        { fecha: constitucion, nombre: 'Día de la Constitución Mexicana' },
        { fecha: benitoJuarez, nombre: 'Natalicio de Benito Juárez' },
        { fecha: formatYmd(juevesSanto), nombre: 'Jueves Santo' },
        { fecha: formatYmd(viernesSanto), nombre: 'Viernes Santo' },
        { fecha: `${year}-05-01`, nombre: 'Día del Trabajo' },
        { fecha: `${year}-09-16`, nombre: 'Día de la Independencia de México' },
        { fecha: `${year}-11-02`, nombre: 'Día de Muertos' },
        { fecha: revolucion, nombre: 'Día de la Revolución Mexicana' },
        { fecha: `${year}-12-25`, nombre: 'Navidad' },
    ];

    if (year >= 2024 && (year - 2024) % 6 === 0) {
        list.push({ fecha: `${year}-10-01`, nombre: 'Transmisión del Poder Ejecutivo Federal' });
    }

    return list;
}

let seededYears = new Set<number>();
let tableEnsured = false;

export async function ensureHolidaysTableAndSeed(years?: number[]): Promise<void> {
    try {
        if (!tableEnsured) {
            await db.query(`
                CREATE TABLE IF NOT EXISTS dias_feriados (
                    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                    fecha DATE NOT NULL UNIQUE,
                    nombre VARCHAR(191) NOT NULL,
                    tipo VARCHAR(50) NOT NULL DEFAULT 'OFICIAL',
                    bloqueado TINYINT(1) NOT NULL DEFAULT 1,
                    tipo_accion VARCHAR(50) NOT NULL DEFAULT 'ALERTA',
                    costo_extra DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                    porcentaje_extra DECIMAL(5,2) NOT NULL DEFAULT 0.00,
                    forzar_tipo_horario VARCHAR(50) NULL,
                    notas TEXT NULL,
                    created_by INT NULL,
                    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            `);
            tableEnsured = true;
        }

        const currentYear = new Date().getFullYear();
        const targetYears = years && years.length > 0 ? years : [currentYear, currentYear + 1];

        for (const y of targetYears) {
            if (seededYears.has(y)) continue;
            const holidays = getMexicanHolidaysForYear(y);
            for (const h of holidays) {
                await db.query(
                    `INSERT IGNORE INTO dias_feriados (fecha, nombre, tipo, bloqueado, tipo_accion, costo_extra, porcentaje_extra, created_at, updated_at)
                     VALUES (?, ?, 'OFICIAL', 1, 'ALERTA', 0.00, 0.00, NOW(), NOW())`,
                    [h.fecha, h.nombre]
                );
            }
            seededYears.add(y);
        }
    } catch (error) {
        console.error('Error en ensureHolidaysTableAndSeed:', error);
    }
}

/**
 * Retorna mapa {'YYYY-MM-DD': HolidayItem} con los días feriados/bloqueados activos.
 */
export async function getActiveBlockedHolidaysMap(): Promise<Record<string, HolidayItem>> {
    try {
        await ensureHolidaysTableAndSeed();
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT id, DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha, nombre, tipo, tipo_accion, costo_extra, porcentaje_extra, forzar_tipo_horario
             FROM dias_feriados
             WHERE bloqueado = 1
             ORDER BY fecha ASC`
        );
        const map: Record<string, HolidayItem> = {};
        for (const row of rows || []) {
            const fecha = String(row.fecha || '').split('T')[0];
            if (!fecha) continue;
            map[fecha] = {
                id: Number(row.id),
                fecha,
                nombre: String(row.nombre || ''),
                tipo: String(row.tipo || 'OFICIAL'),
                tipo_accion: String(row.tipo_accion || 'ALERTA'),
                costo_extra: Number(row.costo_extra) || 0,
                porcentaje_extra: Number(row.porcentaje_extra) || 0,
                forzar_tipo_horario: row.forzar_tipo_horario ? String(row.forzar_tipo_horario) : null,
            };
        }
        return map;
    } catch (error) {
        console.error('Error en getActiveBlockedHolidaysMap:', error);
        return {};
    }
}
