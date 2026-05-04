// HESTIA i18n — English (en)
export default {
  // Navigation
  nav_dashboard:     "Dashboard",
  nav_reservations: "Reservations",
  nav_communication: "Communication",
  nav_settings:      "Settings",
  nav_rooms:         "Rooms",
  nav_services:      "Services",
  nav_schedule:      "Schedule Settings",
  nav_logout:        "Logout",
  
  // Greeting & Buttons
  greeting:          "Welcome!",
  dashboard_title:   "Dashboard",
  btn_new_reservation: "New Reservation",
  
  // Table Columns
  col_room:          "Room",
  col_guest:         "Guest",
  col_status:        "Status",
  col_price_night:   "Price/Night",
  
  // Status
  status_occupied:   "Occupied",
  status_available: "Available",
  status_free:       "Free",
  
  // General
  until:             "until",
  reserved_from:     "Reserved from",
  conflict_badge:    "schedule conflict(s) detected!",
  open_schedule:     "Open Schedule",
  
  // Reservations Page
  page_reservations_title: "Reservation Planning",
  view_month:        "Month",
  view_3months:      "3 Months",
  legend_occupied:   "Occupied",
  legend_available: "Available",
  
  // Rooms Page
  page_rooms_title: "Room Management",
  btn_add_room:      "Add Room",
  rooms_count:       "Hotel Rooms",
  rooms_label:       "Rooms",
  click_details:     "Click for details",
  room_detail_title:"Room",
  room_number:       "Room Number",
  room_type:         "Room Type",
  price_per_night:   "Price / Night",
  price_ron:         "Price per Night (RON)",
  period:            "Period",
  
  // Room Types
  room_type_single: "Single",
  room_type_double: "Double",
  room_type_twin:   "Twin",
  room_type_vip:     "VIP Suite",
  room_type_junior: "Junior Suite",
  room_type_pent:   "Penthouse",
  room_type_family: "Family",
  room_type_other:   "Other",
  
  // Room Services
  active_services:   "Active Services",
  no_services:       "No services assigned",
  btn_edit_room:     "Edit Room",
  btn_release_room: "Release Room",
  btn_save_changes: "Save Changes",
  btn_add_room_confirm: "Add Room",
  
  // Room Validations
  confirm_release:   "Release room",
  confirm_delete_room: "Delete room",
  cant_delete_occupied: "Cannot delete an occupied room!",
  room_num_exists:   "Room number already exists!",
  fill_all_fields:   "Fill in all fields!",
  
  // Services Page
  page_services_title: "Special Services",
  btn_add_service:  "Add Service",
  catalog_title:     "Service Catalog",
  services_per_room:"Services per Room",
  no_rooms_occupied:"No rooms occupied at the moment.",
  
  // Service Details
  service_name:         "Service Name",
  service_name_ph:      "e.g.: Massage, Breakfast, Spa...",
  service_price:        "Price (RON)",
  pricing_mode:         "Pricing Mode",
  
  // Pricing
  pricing_per_service: "per service",
  pricing_per_person:  "per person",
  pricing_per_hour:    "per hour",
  pricing_per_night:   "per night",
  pricing_custom:      "custom",
  
  // Service Availability
  available_hours:  "available",
  available_from:   "Available from",
  available_until:  "Available until",
  
  // Service Modals
  modal_edit_service:   "Edit Service",
  modal_add_service:    "Add New Service",
  btn_add_service_confirm: "Add Service",
  confirm_delete_service: "Delete this service from catalog?",
  
  // Custom Service Pricing
  modal_modify_service: "Modify Service on Room",
  for_room:            "for Room",
  catalog_defaults:    "Catalog defaults",
  catalog_price:       "catalog",
  custom_price_label:  "Custom price",
  custom_price:        "Custom Price (RON)",
  custom_price_hint:   "leave empty to use catalog price",
  custom_pricing_mode: "Custom Pricing Mode",
  custom_note:         "Note / Reason for change",
  custom_note_ph:      "e.g.: 20% loyalty discount, free upgrade...",
  custom_note_hint:    "optional",
  btn_reset:           "Reset",
  
  // Schedule Page
  page_schedule_title: "Service Schedule Settings",
  today_label:          "Today",
  no_conflicts:         "No conflicts — today's schedule is clean!",
  schedule_conflicts:   "schedule conflict(s)",
  reschedule_hint:      "Visit the Services page to reschedule.",
  chronological_list:   "Chronological List",
  no_schedule:          "No schedule.",
  no_schedule_hint:     "Assign services with times on the Services page.",
  timeline_title:       "Timeline by Hour",
  
  // Conflicts & Scheduling
  conflicts_title:  "Schedule conflicts:",
  updated_at:       "Updated",
  hour_label:       "Hour:",
  btn_modify:       "Modify",
  conflict_label:   "Conflict!",
  drag_to_select:   "Drag to select period",
  working_hours:    "Active working hours",
  
  // Reservation Modal
  modal_new_reservation_title: "New Reservation",
  label_guest_name:      "Guest Name",
  label_guest_name_ph:  "Enter full name",
  label_room_select:    "Room Number",
  label_check_in:       "Check-in Date",
  label_check_out:      "Check-out Date",
  choose_date:          "Choose date",
  btn_confirm_reservation: "Confirm Reservation",
  pick_date:            "Pick date",
  fill_name_dates:      "Fill in name and dates!",
  
  // Logout
  logout:               "Logout",
  logout_confirm:      "Are you sure you want to logout?",
  
  // View Labels
  view_dashboard:      "View Dashboard",
  view_reservations:  "View Reservations",
  view_messages:      "View Messages",
  view_settings:      "View Settings",
  
  // Room & Services
  room:                "Room",
  rm:                  "Rm",
  type:                "Type",
  actions:            "Actions",
  edit:                "Edit",
  price:              "Price",
  
  // Months
  months: [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
  ],
  
  months_short: [
    "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
  ],
  
  // Number & Date Helpers
  number_short:     "No.",

  // --- SYSTEM & UTILITY (Added for complete synchronization) ---
  search_placeholder: "Search...",
  no_results: "No results found",
  loading: "Loading...",
  success_save: "Successfully saved!",
  error_occurred: "An error occurred",
  delete_confirmation_title: "Are you sure?",
  btn_cancel: "Cancel",
  btn_delete: "Delete",
  google_translate_help: "Use automatic translation"
};