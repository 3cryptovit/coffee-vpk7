// Суммы хранятся в целых рублях. Предел относится к одной группе.
export const catalog = [
  { id: 'latte', title: 'Латте-арт', price: 1800, minutes: 90, limit: 8 },
  { id: 'filter', title: 'Воронка V60', price: 1500, minutes: 60, limit: 6 },
  { id: 'cup', title: 'Каппинг', price: 1200, minutes: 75, limit: 12 }
];

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function findWorkshop(id) {
  const item = catalog.find(w => w.id === id);
  if (!item) throw new ApiError(404, 'NO_WORKSHOP', 'Занятие не найдено.');
  return item;
}

export function quote(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['workshopId', 'people'].includes(k)) ||
      typeof input.workshopId !== 'string' || !input.workshopId.trim() ||
      !Number.isInteger(input.people) || input.people < 1)
    throw new ApiError(400, 'INVALID_INPUT', 'Нужны workshopId и целое число участников от 1.');
  const { workshopId, people } = input;
  const workshop = findWorkshop(workshopId);
  if (people > workshop.limit)
    throw new ApiError(400, 'GROUP_LIMIT', 'Максимальный размер группы — ' + workshop.limit + '.');
  const subtotal = workshop.price * people;
  const percent = people >= 6 ? 15 : people >= 3 ? 10 : 0;
  const discount = Math.round(subtotal * percent / 100);
  return { workshopId, people, subtotal, percent, discount, total: subtotal - discount };
}
