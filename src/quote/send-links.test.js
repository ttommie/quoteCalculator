import { describe, expect, it } from 'vitest';
import { customerEmail, customerPhone, emailLink, quoteSubject, textLink } from './send-links.js';

const doc = (contact) => ({
  currency: 'USD',
  number: 'Q-1001',
  business: { name: 'Bright Clean', phone: '', email: '', contactLines: [] },
  customer: { name: 'Jane Doe', contact, address: '' },
  lines: [{ label: 'Driveway', amount: 180 }],
  adjustments: [],
  total: 180,
  validUntil: '',
  notes: '',
});

describe('customer contact', () => {
  it('finds an email', () => {
    expect(customerEmail('jane@example.com')).toBe('jane@example.com');
    expect(customerEmail('Email: jane@example.com please')).toBe('jane@example.com');
    expect(customerPhone('jane@example.com')).toBe('');
  });
  it('finds a phone number', () => {
    expect(customerPhone('(512) 555-0193')).toBe('5125550193');
    expect(customerPhone('+1 512-555-0193')).toBe('+15125550193');
    expect(customerEmail('(512) 555-0193')).toBe('');
  });
  it('ignores anything else', () => {
    expect(customerPhone('call after 5')).toBe('');
    expect(customerEmail('')).toBe('');
  });
});

describe('links', () => {
  it('emails the customer with a subject and the quote', () => {
    const url = emailLink(doc('jane@example.com'));
    expect(url.startsWith('mailto:jane@example.com?subject=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Service Quote Q-1001 from Bright Clean');
    expect(decodeURIComponent(url)).toContain('Total: $180');
  });
  it('texts the customer with the quote', () => {
    const url = textLink(doc('(512) 555-0193'));
    expect(url.startsWith('sms:5125550193?&body=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Driveway');
  });
  it('leaves the recipient empty when there is none', () => {
    expect(emailLink(doc('(512) 555-0193')).startsWith('mailto:?subject=')).toBe(true);
    expect(textLink(doc('jane@example.com')).startsWith('sms:?&body=')).toBe(true);
  });
  it('builds the subject without a business name', () => {
    expect(quoteSubject({ number: 'Q-1', business: { name: '' } })).toBe('Service Quote Q-1');
  });
});
