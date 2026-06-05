// In-memory payment store
// In production this would be PCI DSS compliant storage — card data is never stored raw
const payments = [];
const refunds = [];

// Simulated payment gateway responses
const GATEWAY_RESPONSES = {
  success: { code: '00', message: 'Approved' },
  insufficient_funds: { code: '51', message: 'Insufficient funds' },
  card_declined: { code: '05', message: 'Do not honour' },
  invalid_card: { code: '14', message: 'Invalid card number' }
};

// Mask card number for PCI DSS compliance — only last 4 digits stored
function maskCardNumber(cardNumber) {
  const cleaned = cardNumber.replace(/\s/g, '');
  return `**** **** **** ${cleaned.slice(-4)}`;
}

// Simulate Luhn algorithm check for card validation
function isValidCardNumber(cardNumber) {
  const cleaned = cardNumber.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(cleaned)) return false;
  let sum = 0;
  let isEven = false;
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned[i], 10);
    if (isEven) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    isEven = !isEven;
  }
  return sum % 10 === 0;
}

module.exports = { payments, refunds, GATEWAY_RESPONSES, maskCardNumber, isValidCardNumber };
