// Ошибки DRF вида { "password": ["…", "…"] } → { password: "… …" } для полей формы.
// fields — имена полей, у которых есть место под ошибку; остальное (detail,
// non_field_errors, …) возвращается одним текстом в rest.
export function splitServerErrors(error, fields) {
  const data = error.data
  if (data === null || typeof data !== 'object' || typeof data.detail === 'string') {
    return { fields: {}, rest: error.message }
  }
  const byField = {}
  const rest = []
  for (const [field, messages] of Object.entries(data)) {
    const text = [].concat(messages).join(' ')
    if (fields.includes(field)) {
      byField[field] = text
    } else {
      rest.push(text)
    }
  }
  return { fields: byField, rest: rest.length > 0 ? rest.join(' ') : null }
}
