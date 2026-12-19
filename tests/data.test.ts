import { describe, expect, it } from 'vitest';
import {
  alignmentStats,
  asciiBytes,
  bytesToBinary,
  bytesToHex,
  changedOffsets,
  checksum16,
  dataArchives,
  decodeField,
  evaluateStructure,
  indexPuzzles,
  runArrayOps,
  STRUCT_EXPECTED,
  structureRecordBytes,
  toBase64,
  u16be,
  u32be,
} from '../src/core/data/archive';

describe('archive diff and byte decoding', () => {
  it('A-17: one overwritten temperature value changes in the second record', () => {
    const a17 = dataArchives.find((a) => a.id === 'A-17')!;
    expect(a17.task.answer).toBe('21.5');
    // Two 12-byte records; the temperature field of the second record starts at byte 14.
    const oldTempRaw = decodeField(a17.oldBytes, 14, 2, 'i16');
    const newTempRaw = decodeField(a17.newBytes, 14, 2, 'i16');
    expect(oldTempRaw).toBe(215);
    expect(newTempRaw).toBe(275);
    expect((oldTempRaw as number) / 10).toBe(21.5);
    expect((newTempRaw as number) / 10).toBe(27.5);
    const changed = changedOffsets(a17.oldBytes, a17.newBytes, 0);
    expect(changed).toContain(14);
    expect(changed).toContain(15);
    // First record is untouched.
    expect(changed.every((i) => i >= 12)).toBe(true);
  });

  it('B-03: the new snapshot carries a 2-byte prefix, so shift +2 reveals the real change', () => {
    const b03 = dataArchives.find((a) => a.id === 'B-03')!;
    expect(b03.task.answer).toBe('2');
    expect(b03.newBytes.length - b03.oldBytes.length).toBe(2);
    const shift0 = alignmentStats(b03.oldBytes, b03.newBytes, 0);
    const shift2 = alignmentStats(b03.oldBytes, b03.newBytes, 2);
    expect(shift2.same).toBeGreaterThan(shift0.same);
    expect(shift2.same).toBe(shift2.compared - 1);
    expect(changedOffsets(b03.oldBytes, b03.newBytes, 2)).toHaveLength(1);
    expect(changedOffsets(b03.oldBytes, b03.newBytes, 0).length).toBeGreaterThan(5);
  });

  it('computes alignment stats and hex/binary/base64 encodings', () => {
    const oldBytes = asciiBytes('LAB!');
    const newBytes = [0, ...oldBytes];
    expect(alignmentStats(oldBytes, newBytes, 1)).toEqual({ same: 4, compared: 4 });
    expect(changedOffsets(oldBytes, newBytes, 1)).toEqual([]);
    expect(changedOffsets(oldBytes, newBytes, 0)).toEqual([0, 1, 2, 3]);
    expect(bytesToHex([0, 15, 255])).toBe('00 0F FF');
    expect(bytesToBinary([1, 128])).toBe('00000001 10000000');
    expect(toBase64(asciiBytes('IDEA'))).toBe('SURFQQ==');
    expect(checksum16([1, 2, 3, 255])).toBe(261);
  });
});

describe('structure reconstruction', () => {
  it('covers a 16-byte record with the expected schema and a valid checksum', () => {
    expect(structureRecordBytes).toHaveLength(16);
    expect(structureRecordBytes.slice(0, 4)).toEqual(asciiBytes('LAB1'));
    const evaluation = evaluateStructure(STRUCT_EXPECTED);
    expect(evaluation.fullyCovered).toBe(true);
    expect(evaluation.checksumValid).toBe(true);
    expect(evaluation.segments).toHaveLength(STRUCT_EXPECTED.length);
    expect(evaluation.passed).toBe(true);
    expect(evaluateStructure(['ascii4', 'u8']).fullyCovered).toBe(false);
    expect(evaluateStructure(['ascii4', 'u8']).passed).toBe(false);
    expect(evaluateStructure([...STRUCT_EXPECTED, 'u8']).passed).toBe(false);
    // Corrupt the last data byte: checksum should fail while coverage remains complete.
    const corrupted = [...structureRecordBytes];
    corrupted[13] = corrupted[13] ^ 0xff;
    const bad = evaluateStructure(STRUCT_EXPECTED, corrupted);
    expect(bad.checksumValid).toBe(false);
  });

  it('round-trips big-endian integers and ascii', () => {
    expect(u16be(0x1234)).toEqual([0x12, 0x34]);
    expect(u32be(0x01020304)).toEqual([1, 2, 3, 4]);
    expect(decodeField([0x12, 0x34], 0, 2, 'u16')).toBe(0x1234);
    expect(decodeField(asciiBytes('IDEA'), 0, 4, 'ascii')).toBe('IDEA');
    expect(decodeField([0xff, 0xfe], 0, 2, 'i16')).toBe(-2);
  });
});

describe('index tracking puzzles', () => {
  it('applies array operations step by step and reaches the published answer', () => {
    expect(runArrayOps([1, 2, 3], [{ kind: 'set', index: 1, value: 9, label: 's' }], 1)).toEqual([
      [1, 2, 3],
      [1, 9, 3],
    ]);
    expect(indexPuzzles).toHaveLength(2);
    for (const puzzle of indexPuzzles) {
      const states = runArrayOps(puzzle.initial, puzzle.ops, puzzle.ops.length);
      expect(states).toHaveLength(puzzle.ops.length + 1);
      const finalValue = states.at(-1)![puzzle.targetIndex];
      expect(finalValue).toBe(puzzle.answer);
    }
  });
});
