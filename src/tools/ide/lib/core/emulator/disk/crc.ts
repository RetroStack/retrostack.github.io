/**
 * The CRC a floppy carries after every ID field and every sector's data:
 * CRC-16/CCITT. Polynomial 1021H, started at FFFFH, the high bit of each byte
 * first; on the disk the high byte comes first.
 *
 * On a single-density (FM) track it runs over the address mark and the bytes
 * after it. On a double-density (MFM) track the three A1 sync bytes before the
 * mark are counted as well.
 */

export function crc16(bytes: ArrayLike<number>, crc = 0xffff): number {
  for (let i = 0; i < bytes.length; i++) {
    crc ^= (bytes[i]! & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** The CRC as it stands when a mark begins: started afresh, or run over a double-density track's three sync bytes. */
const atMark = (doubleDensity: boolean) => (doubleDensity ? crc16([0xa1, 0xa1, 0xa1]) : 0xffff);

/** The CRC of an ID field: the FE mark, then track, side, sector and length code. */
export function idCrc(id: ArrayLike<number>, doubleDensity: boolean): number {
  return crc16(id, crc16([0xfe], atMark(doubleDensity)));
}

/** The CRC of a sector's data: its data mark (FB, or F8 for deleted data), then the bytes. */
export function dataCrc(mark: number, data: ArrayLike<number>, doubleDensity: boolean): number {
  return crc16(data, crc16([mark], atMark(doubleDensity)));
}
