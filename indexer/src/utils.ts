export function standardizeAddress(handle: string) {
  if (handle.startsWith("0x")) return `0x${handle.slice(2).padStart(64, "0")}`;
  else return `0x${handle.padStart(64, "0")}`;
}

export function getTime() {
  return Math.floor(Date.now() / 1000);
}

export function toNumber(value: string) {
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

export function stringifyJSON(obj: Object) {
  return JSON.stringify(obj, (_, value) =>
    typeof value === "bigint" ? value.toString() : value
  );
}

export function timestampToISO(timestamp: {
  seconds: bigint;
  nanos: number;
}): string {
  const ms =
    Number(timestamp.seconds) * 1000 + Math.floor(timestamp.nanos / 1000000);
  return new Date(ms).toISOString();
}
