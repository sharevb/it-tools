// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import CInputNumberI18N from './n-input-number-i18n.vue';
import { formatNumber, parseNumber } from './n-input-number-i18n.utils';

describe('CInputNumberI18N', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('Should render', async () => {
    const wrapper = mount(CInputNumberI18N);

    expect(wrapper.html()).toBeDefined();
  });

  it('Format value', () => {
    expect(formatNumber(1.3)).to.equal('1.3');
  });

  it('Format very small and very large values without exponent', () => {
    expect(formatNumber(5e-7)).to.equal('0.0000005');
    expect(formatNumber(-4.9200616e-7)).to.equal('-0.00000049200616');
    expect(formatNumber(1.5e21)).to.equal('1500000000000000000000');
    expect(parseNumber(formatNumber(5e-7))).to.equal(5e-7);
  });

  it('Parse a dot value', () => {
    expect(parseNumber('1.3')).to.equal(1.3);
  });

  it('Parse a comma value', () => {
    expect(parseNumber('1,3')).to.equal(1.3);
  });

  it('Parse a single comma between thousands', () => {
    expect(parseNumber('100,000')).to.equal(100000);
    expect(parseNumber('-1,225')).to.equal(-1225);
    expect(parseNumber('$25,000')).to.equal(25000);
  });

  it('Parse a single comma before decimals', () => {
    expect(parseNumber('0,125')).to.equal(0.125);
    expect(parseNumber('1,25')).to.equal(1.25);
    expect(parseNumber('1,2255')).to.equal(1.2255);
    expect(parseNumber('1225,125')).to.equal(1225.125);
    expect(parseNumber('1.225')).to.equal(1.225);
  });

  it('Parse a other values', () => {
    expect(parseNumber('$1,225.12')).to.equal(1225.12);
    expect(parseNumber('1,225.12')).to.equal(1225.12);
    expect(parseNumber('1.225,12')).to.equal(1225.12);
    expect(parseNumber('1225,12')).to.equal(1225.12);
    expect(parseNumber('1225.12')).to.equal(1225.12);
    expect(parseNumber('1,111,1225.12')).to.equal(11111225.12);
    expect(parseNumber('1.111.1225,12')).to.equal(11111225.12);
    expect(parseNumber('1.111.1225,12')).to.equal(11111225.12);
    expect(parseNumber('1.111.122')).to.equal(1111122);
  });
});
