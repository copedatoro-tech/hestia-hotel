export let rooms = JSON.parse(localStorage.getItem('hestia_rooms')) || [
    { num: "101", type: "Standard", guest: "-", status: "Disponibil", price: "250 RON", checkIn: null, checkOut: null, services: [], servicePrices: {} },
    { num: "102", type: "Double", guest: "-", status: "Disponibil", price: "350 RON", checkIn: null, checkOut: null, services: [], servicePrices: {} },
    { num: "103", type: "Apartament", guest: "-", status: "Disponibil", price: "500 RON", checkIn: null, checkOut: null, services: [], servicePrices: {} }
];

export let hotelServices = JSON.parse(localStorage.getItem('hestia_custom_services')) || [
    { name: "Room Service", unit: "serviciu" },
    { name: "Mic Dejun", unit: "persoană" },
    { name: "Parcare", unit: "zi" }
];

export function updateStorage() {
    localStorage.setItem('hestia_rooms', JSON.stringify(rooms));
    localStorage.setItem('hestia_custom_services', JSON.stringify(hotelServices));
}

export function formatDateRO(dateStr) {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return date.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });
}