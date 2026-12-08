import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '../../api.js'
import Field from '../../components/Field.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { splitServerErrors } from '../../utils/fieldErrors.js'

const EMPTY = { make: '', car_model: '', year: '' }

function GaragePage() {
  useDocumentTitle('Мой гараж')
  const garage = useFetch(api.fetchGarage, 'garage')
  const models = useFetch(api.fetchCarModels, 'car-models')
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [sending, setSending] = useState(false)

  if (garage.status === 'loading' || models.status === 'loading') return <Loading />
  if (garage.status === 'error') return <ErrorMessage error={garage.error} onRetry={garage.reload} />
  if (models.status === 'error') return <ErrorMessage error={models.error} onRetry={models.reload} />

  const makes = [...new Map(models.data.map((m) => [m.make_id, m.make])).entries()]
  const modelsOfMake = models.data.filter((m) => String(m.make_id) === form.make)
  const chosen = models.data.find((m) => String(m.id) === form.car_model)

  function change(event) {
    const { name, value } = event.target
    // сменили марку — модель выбираем заново
    setForm(name === 'make' ? { ...form, make: value, car_model: '' } : { ...form, [name]: value })
  }

  async function submit(event) {
    event.preventDefault()
    const found = {}
    if (!form.car_model) found.car_model = 'Выберите марку и модель.'
    if (!/^\d{4}$/.test(form.year)) found.year = 'Год — четыре цифры.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSending(true)
    setServerError(null)
    try {
      const car = await api.addGarageCar({ car_model: Number(form.car_model), year: Number(form.year) })
      garage.setData((cars) => [...cars, car])
      setForm(EMPTY)
    } catch (error) {
      const { fields, rest } = splitServerErrors(error, ['car_model', 'year'])
      setErrors(fields)
      setServerError(rest)
    } finally {
      setSending(false)
    }
  }

  async function remove(car) {
    if (!window.confirm(`Убрать ${car.title} из гаража?`)) return
    try {
      await api.removeGarageCar(car.id)
      garage.setData((cars) => cars.filter((item) => item.id !== car.id))
    } catch (error) {
      setServerError(error.message)
    }
  }

  return (
    <div className="garage">
      <h1>Мой гараж</h1>
      <p className="muted">
        По машинам из гаража каталог подбирает запчасти, а при оформлении заказа мы
        предупредим о неподходящих.
      </p>
      {garage.data.length === 0 ? (
        <p>В гараже пока нет машин.</p>
      ) : (
        <ul className="garage-list">
          {garage.data.map((car) => (
            <li key={car.id} className="card">
              <span>{car.title}</span>
              <Link to={`/?garage=${car.id}`}>Запчасти для неё</Link>
              <button type="button" className="link-button danger" onClick={() => remove(car)}>
                Удалить
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="form card" onSubmit={submit} noValidate>
        <h2>Добавить автомобиль</h2>
        {serverError && (
          <p className="alert" role="alert">
            {serverError}
          </p>
        )}
        <div className="row">
          <Field label="Марка">
            <select name="make" value={form.make} onChange={change}>
              <option value="">Выберите марку</option>
              {makes.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Модель" error={errors.car_model}>
            <select name="car_model" value={form.car_model} onChange={change} disabled={!form.make}>
              <option value="">Выберите модель</option>
              {modelsOfMake.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Год выпуска" name="year" type="number" inputMode="numeric"
            value={form.year} onChange={change} error={errors.year}
            hint={chosen ? `Выпускалась с ${chosen.year_from} по ${chosen.year_to}` : undefined} />
        </div>
        <button type="submit" className="button primary" disabled={sending}>
          {sending ? 'Добавляем…' : 'Добавить в гараж'}
        </button>
      </form>
    </div>
  )
}

export default GaragePage
