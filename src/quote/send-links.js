/**
 * Email and text links for a quote. They open the phone's or computer's own
 * mail or messages app with the quote already written in, addressed to the
 * customer when their "Phone or email" box holds one.
 */
import { quoteToText } from './text.js';

/** The customer's email address, if the contact box holds one. */
export function customerEmail(contact) {
  const m = /[^\s<>,;]+@[^\s<>,;]+\.[^\s<>,;]+/.exec(String(contact ?? ''));
  return m ? m[0] : '';
}

/** The customer's phone number as digits (with a leading + kept), if the contact box holds one. */
export function customerPhone(contact) {
  const s = String(contact ?? '');
  if (customerEmail(s)) return '';
  const digits = s.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return digits.replace(/\D/g, '').length >= 7 ? digits : '';
}

/** "Service Quote Q-1001 from Bright Clean" */
export function quoteSubject(doc) {
  return ['Service Quote', doc.number, doc.business.name && `from ${doc.business.name}`].filter(Boolean).join(' ');
}

/** mailto: link with the subject and the whole quote as the message. */
export function emailLink(doc) {
  const to = encodeURIComponent(customerEmail(doc.customer.contact)).replace(/%40/g, '@');
  return `mailto:${to}?subject=${encodeURIComponent(quoteSubject(doc))}&body=${encodeURIComponent(quoteToText(doc))}`;
}

/**
 * sms: link with the whole quote as the message. "?&body=" is the one form both
 * iPhones and Android phones read.
 */
export function textLink(doc) {
  return `sms:${encodeURIComponent(customerPhone(doc.customer.contact)).replace(/%2B/g, '+')}?&body=${encodeURIComponent(quoteToText(doc))}`;
}
