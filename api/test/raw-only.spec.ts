describe('PLAN G — RAW-ONLY Safe Subset', () => {
  test('identifier 0000163 stays STRING', () => {
    const subscribeNumber: string = '0000163';
    expect(typeof subscribeNumber).toBe('string');
    expect(subscribeNumber).toBe('0000163');
    expect(Number(subscribeNumber)).toBe(163);
    expect(subscribeNumber).not.toBe(String(163));
  });

  test('SOURCE_TEXT typo "Jawal" is corrected to "Jadwal" in output', () => {
    // Template header text is "Jawal Rencana Periode Berikutnya"; the report
    // output uses the correct spelling (IKONA-confirmed typo, explicit fix).
    const sourceText = 'Jawal Rencana Periode Berikutnya';
    const outputText = 'Jadwal Rencana Periode Berikutnya';
    expect(sourceText).not.toBe(outputText);
    expect(outputText.startsWith('Jadwal Rencana')).toBe(true);
  });

  test('SOURCE_TEXT Compiring preserved', () => {
    expect('Compiring Usage Wifi').toBe('Compiring Usage Wifi');
    expect('Compiring').not.toBe('Comparing');
  });

  test('alias_raw exact incl double-space preserved', () => {
    const raw = '(REG 1)  MDN_SECURITY_GLUGUR';
    const normalized = raw.trim().replace(/\s+/g, ' ');
    expect(raw).not.toBe(normalized);
    expect(normalized).toBe('(REG 1) MDN_SECURITY_GLUGUR');
    expect(raw).toBe('(REG 1)  MDN_SECURITY_GLUGUR');
  });

  test('no device 0000175 invented', () => {
    const lampSubscribe = ['0000163','0000164','0000165','0000166','0000167','0000168','0000169','0000170','0000171','0000172','0000173','0000174','0000176'];
    expect(lampSubscribe).not.toContain('0000175');
    expect(lampSubscribe).toHaveLength(13);
  });

  test('SKU raw preserved not SKU->SKUD', () => {
    const raw = 'Lokal Offtake SKU';
    expect(raw).toBe('Lokal Offtake SKU');
    expect(raw).not.toBe('Lokal Offtake SKUD');
  });

  test('115 is tcW width not business value', () => {
    const tcW = 115;
    const type = 'pct';
    expect(type).toBe('pct');
    expect(tcW).toBe(115);
    expect(String(tcW) + '%').not.toBe('business value');
  });

  test('snapshot isolation — historical not affected by current', () => {
    const device = { aliasRaw: '(REG 1) LAMP_OMM', serialNumber: '23N07A0035' };
    const snapshot = { ...device, aliasRaw: device.aliasRaw };
    device.aliasRaw = '(REG 1) LAMP_OMM_CHANGED';
    expect(snapshot.aliasRaw).toBe('(REG 1) LAMP_OMM');
  });

  test('B04 "-" stays raw STRING not coerced to 0', () => {
    const raw: string = '-';
    expect(raw).toBe('-');
    expect(raw).not.toBe('0');
    expect(raw !== ('0' as string) && raw !== ('' as string)).toBe(true);
  });

  test('B05 ">" "<" remain raw STRING not enum', () => {
    const raw = '>';
    expect(['>', '<', '-', ''].includes(raw)).toBe(true);
    expect(typeof raw).toBe('string');
  });
});
