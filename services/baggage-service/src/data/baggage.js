// Baggage status lifecycle:
// registered → check_in_drop → security_screening → loaded → in_transit → arrived → collected
// Any step can go to: lost | damaged

const baggageItems = [];

const STATUS_FLOW = [
  'registered',
  'check_in_drop',
  'security_screening',
  'loaded',
  'in_transit',
  'arrived',
  'collected'
];

const STATUS_DESCRIPTIONS = {
  registered: 'Baggage registered at check-in counter',
  check_in_drop: 'Baggage dropped at check-in belt',
  security_screening: 'Baggage undergoing security screening',
  loaded: 'Baggage loaded onto aircraft',
  in_transit: 'Flight is in transit — baggage on board',
  arrived: 'Flight arrived — baggage on baggage carousel',
  collected: 'Baggage collected by passenger',
  lost: 'Baggage could not be located — investigation underway',
  damaged: 'Baggage arrived with damage — report filed'
};

module.exports = { baggageItems, STATUS_FLOW, STATUS_DESCRIPTIONS };
