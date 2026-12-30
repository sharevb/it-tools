import { describe, expect, it } from 'vitest';
import { getOption43Infos } from './option43-generator.service';

describe('getOption43Infos', () => {
  it('builds the value from the addresses', () => {
    expect(getOption43Infos('192.168.0.15', 'cisco_01', 'genuine')).toContain('f104c0a8000f');
    expect(getOption43Infos('192.168.0.15\n192.168.0.16', 'aruba_01', 'genuine')).toContain(
      '192.168.0.15 192.168.0.16',
    );
  });

  it('gives the whole address for cnMaestro, not its first character', () => {
    expect(getOption43Infos('192.168.0.15', 'cambium_01', 'genuine')).toContain('"https://192.168.0.15"');
  });

  it('never lets anything but addresses through, since the result is shown as HTML', () => {
    const payload = '192.168.0.15\n<img src=x onerror=alert(1)>';
    for (const wifiVendor of ['cisco_01', 'aruba_01', 'ruckus_01', 'fortinet_01', 'cambium_01', 'linux_01']) {
      expect(getOption43Infos(payload, wifiVendor, 'genuine')).not.toContain('<img');
    }
  });
});
