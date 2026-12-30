import type { Business } from "./business.ts";

const open = { closed: false, open: "09:00", close: "17:30" };

/** A fictional salon. The phone number is from Ofcom's range reserved for drama. */
export const seed: Business = {
  name: "Tidewell Dog Grooming",
  phone: "01632 960417",
  email: "hello@tidewell.example",
  address: "14 Harbour Row, Tidewell",
  timezone: "Europe/London",
  currency: "GBP",
  locale: "en-GB",
  hour12: true,
  hours: [
    { closed: true, open: "09:00", close: "17:30" },
    open,
    open,
    { closed: false, open: "09:00", close: "19:00" },
    open,
    { closed: false, open: "08:30", close: "16:00" },
    { closed: true, open: "09:00", close: "17:30" },
  ],
  prices: [
    { id: "bath", service: "Bath and brush", small: 2800, medium: 3600, large: 4800 },
    { id: "full", service: "Full groom", small: 4200, medium: 5400, large: 7200 },
    { id: "puppy", service: "Puppy first visit", small: 2200, medium: 2200, large: 2600 },
    { id: "nails", service: "Nail trim", small: 1000, medium: 1000, large: 1200 },
  ],
  notes: [
    { id: "sizes", title: "Dog sizes", text: "Small is up to 10 kg, such as a Jack Russell or shih tzu. Medium is 10 to 25 kg, such as a cocker spaniel. Large is over 25 kg, such as a Labrador or golden retriever." },
    { id: "vaccines", title: "Vaccinations", text: "Dogs need up-to-date vaccinations before their first visit. Bring the vaccination card or a photo of it. Puppies can come two weeks after their second vaccination." },
    { id: "nervous", title: "Nervous dogs", text: "We take nervous dogs. Tell us when you book. We can offer the first appointment of the day, when the salon is quiet, and you can stay for the first few minutes. We stop if a dog is too distressed. We never sedate." },
    { id: "matted", title: "Matted coats", text: "A badly matted coat may need clipping short. We talk to you before we do it. Dematting adds £12 for each 15 minutes." },
    { id: "cancel", title: "Cancelling", text: "Please give 48 hours' notice to cancel or move an appointment. Later than that, we charge half the price." },
    { id: "parking", title: "Parking", text: "Free parking for 30 minutes on Harbour Row. The nearest long-stay car park is Quay Street, 3 minutes on foot." },
    { id: "booking", title: "How to book", text: "Book by phone or email. The assistant cannot book appointments." },
  ],
};
