// Static demonstration data for UI preview purposes only.
// No live GPS, backend, or real-time telemetry is connected.

export const DEMO_ROUTES = [
  {
    id: 'route-101',
    routeNumber: 'Route 101',
    routeName: 'North Campus Loop',
    busNumber: 'BUS-104',
    driverName: 'Marcus Vance (Demo)',
    status: 'On Schedule',
    capacity: '28 / 45 Seats',
    currentStop: 'Science & Engineering Hall',
    nextStop: 'Central Library',
    estimatedArrival: '4 mins',
    lastUpdated: '10:15 AM (Demo)',
    stops: [
      { name: 'Main Campus Gate', time: '10:00 AM', passed: true },
      { name: 'Student Union', time: '10:07 AM', passed: true },
      { name: 'Science & Engineering Hall', time: '10:15 AM', current: true },
      { name: 'Central Library', time: '10:19 AM', passed: false },
      { name: 'North Residence Halls', time: '10:26 AM', passed: false },
    ],
  },
  {
    id: 'route-102',
    routeNumber: 'Route 102',
    routeName: 'East Dorms Express',
    busNumber: 'BUS-208',
    driverName: 'Elena Rostova (Demo)',
    status: 'On Schedule',
    capacity: '19 / 45 Seats',
    currentStop: 'East Housing Commons',
    nextStop: 'Business School',
    estimatedArrival: '6 mins',
    lastUpdated: '10:14 AM (Demo)',
    stops: [
      { name: 'East Parking Lot', time: '10:05 AM', passed: true },
      { name: 'East Housing Commons', time: '10:14 AM', current: true },
      { name: 'Business School', time: '10:20 AM', passed: false },
      { name: 'Main Campus Gate', time: '10:28 AM', passed: false },
    ],
  },
  {
    id: 'route-103',
    routeNumber: 'Route 103',
    routeName: 'Athletics & West Quad',
    busNumber: 'BUS-312',
    driverName: 'David Chen (Demo)',
    status: 'At Stop',
    capacity: '34 / 45 Seats',
    currentStop: 'Recreation Center',
    nextStop: 'Medical Sciences',
    estimatedArrival: '3 mins',
    lastUpdated: '10:12 AM (Demo)',
    stops: [
      { name: 'West Stadium', time: '10:02 AM', passed: true },
      { name: 'Recreation Center', time: '10:12 AM', current: true },
      { name: 'Medical Sciences', time: '10:15 AM', passed: false },
      { name: 'Central Library', time: '10:22 AM', passed: false },
    ],
  },
];

