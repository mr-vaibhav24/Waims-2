import zlib from 'node:zlib';

export interface ZipEntry {
  name: string;
  data: Buffer | string;
  compress?: boolean; // if false, store uncompressed (method 0)
}

/**
 * Lightweight, zero-dependency ZIP archive generator adhering to PKWARE ZIP specification.
 * Crucial for EPUB 3 compliance where the 'mimetype' file MUST be uncompressed at byte 0.
 */
export class ZipArchive {
  private entries: ZipEntry[] = [];

  public addFile(name: string, data: Buffer | string, compress: boolean = true): this {
    this.entries.push({ name, data, compress });
    return this;
  }

  public toBuffer(): Buffer {
    const fileRecords: Array<{
      nameBuf: Buffer;
      compressedData: Buffer;
      crc: number;
      uncompressedSize: number;
      compressedSize: number;
      method: number;
      offset: number;
    }> = [];

    const localParts: Buffer[] = [];
    let currentOffset = 0;

    for (const entry of this.entries) {
      const nameBuf = Buffer.from(entry.name, 'utf-8');
      const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf-8');
      const crc = zlib.crc32(rawData);
      const uncompressedSize = rawData.length;

      let method = 0;
      let compressedData = rawData;

      if (entry.compress && uncompressedSize > 0) {
        method = 8; // Deflate
        compressedData = zlib.deflateRawSync(rawData);
      }

      const compressedSize = compressedData.length;

      // Local file header: 30 bytes + nameBuf.length
      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0); // Signature
      localHeader.writeUInt16LE(20, 4);          // Version needed (2.0)
      localHeader.writeUInt16LE(0, 6);           // Flags
      localHeader.writeUInt16LE(method, 8);      // Compression method
      localHeader.writeUInt16LE(0, 10);          // Mod time
      localHeader.writeUInt16LE(0, 12);          // Mod date
      localHeader.writeUInt32LE(crc, 14);        // CRC-32
      localHeader.writeUInt32LE(compressedSize, 18);   // Compressed size
      localHeader.writeUInt32LE(uncompressedSize, 22); // Uncompressed size
      localHeader.writeUInt16LE(nameBuf.length, 26);   // Filename length
      localHeader.writeUInt16LE(0, 28);                // Extra field length

      fileRecords.push({
        nameBuf,
        compressedData,
        crc,
        uncompressedSize,
        compressedSize,
        method,
        offset: currentOffset,
      });

      localParts.push(localHeader, nameBuf, compressedData);
      currentOffset += localHeader.length + nameBuf.length + compressedData.length;
    }

    const centralDirectoryParts: Buffer[] = [];
    let centralDirectorySize = 0;

    for (const rec of fileRecords) {
      // Central directory header: 46 bytes + nameBuf.length
      const cdHeader = Buffer.alloc(46);
      cdHeader.writeUInt32LE(0x02014b50, 0); // Signature
      cdHeader.writeUInt16LE(20, 4);          // Version made by
      cdHeader.writeUInt16LE(20, 6);          // Version needed
      cdHeader.writeUInt16LE(0, 8);           // Flags
      cdHeader.writeUInt16LE(rec.method, 10); // Method
      cdHeader.writeUInt16LE(0, 12);          // Mod time
      cdHeader.writeUInt16LE(0, 14);          // Mod date
      cdHeader.writeUInt32LE(rec.crc, 16);    // CRC-32
      cdHeader.writeUInt32LE(rec.compressedSize, 20);
      cdHeader.writeUInt32LE(rec.uncompressedSize, 24);
      cdHeader.writeUInt16LE(rec.nameBuf.length, 28);
      cdHeader.writeUInt16LE(0, 30);          // Extra field length
      cdHeader.writeUInt16LE(0, 32);          // File comment length
      cdHeader.writeUInt16LE(0, 34);          // Disk start
      cdHeader.writeUInt16LE(0, 36);          // Internal attributes
      cdHeader.writeUInt32LE(0, 38);          // External attributes
      cdHeader.writeUInt32LE(rec.offset, 42); // Relative offset of local header

      centralDirectoryParts.push(cdHeader, rec.nameBuf);
      centralDirectorySize += cdHeader.length + rec.nameBuf.length;
    }

    // End of Central Directory record: 22 bytes
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);       // Signature
    eocd.writeUInt16LE(0, 4);                // Disk number
    eocd.writeUInt16LE(0, 6);                // Central dir start disk
    eocd.writeUInt16LE(fileRecords.length, 8);  // Entries this disk
    eocd.writeUInt16LE(fileRecords.length, 10); // Total entries
    eocd.writeUInt32LE(centralDirectorySize, 12); // Central dir size
    eocd.writeUInt32LE(currentOffset, 16);   // Offset of central dir
    eocd.writeUInt16LE(0, 20);               // Comment length

    return Buffer.concat([...localParts, ...centralDirectoryParts, eocd]);
  }

  /**
   * Reads and decompresses an entry from a valid ZIP buffer.
   */
  public static readEntry(buffer: Buffer, targetName: string): Buffer | null {
    let offset = 0;
    while (offset + 30 <= buffer.length) {
      const sig = buffer.readUInt32LE(offset);
      if (sig !== 0x04034b50) break; // Not a local file header

      const method = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);

      const name = buffer.toString('utf-8', offset + 30, offset + 30 + nameLen);
      const dataOffset = offset + 30 + nameLen + extraLen;

      if (name === targetName) {
        const rawSlice = buffer.subarray(dataOffset, dataOffset + compressedSize);
        if (method === 8) {
          return zlib.inflateRawSync(rawSlice);
        }
        return rawSlice;
      }

      offset = dataOffset + compressedSize;
    }
    return null;
  }
}
