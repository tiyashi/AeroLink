// In-memory store for check-ins and seat maps
const checkins = [];

// Seat map per flight — tracks which seats are taken
// Rows 1-10: First Class, 11-20: Business, 21-50: Economy
const seatMaps = {};

function getSeatMap(flightId) {
  if (!seatMaps[flightId]) {
    const seats = [];
    const columns = ['A', 'B', 'C', 'D', 'E', 'F'];

    for (let row = 1; row <= 50; row++) {
      for (const col of columns) {
        let cabinClass;
        if (row <= 10) cabinClass = 'first';
        else if (row <= 20) cabinClass = 'business';
        else cabinClass = 'economy';

        seats.push({
          seatNumber: `${row}${col}`,
          row,
          column: col,
          cabinClass,
          isOccupied: false,
          occupiedBy: null
        });
      }
    }
    seatMaps[flightId] = seats;
  }
  return seatMaps[flightId];
}

module.exports = { checkins, getSeatMap };
