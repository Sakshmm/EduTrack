/** Copy of `object` without keys whose value is undefined (safe for $set). */
export function compact(object) {
    return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}
