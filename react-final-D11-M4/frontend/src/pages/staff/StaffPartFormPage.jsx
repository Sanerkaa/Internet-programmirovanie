import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import * as api from '../../api.js'
import Field from '../../components/Field.jsx'
import PartImage from '../../components/PartImage.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { splitServerErrors } from '../../utils/fieldErrors.js'

const FIELDS = [
  'name', 'article', 'slug', 'description', 'price', 'stock', 'category', 'manufacturer',
  'image', 'compatible_models',
]

const EMPTY = {
  name: '', article: '', slug: '', description: '', price: '', stock: '0',
  category: '', manufacturer: '', is_universal: false, is_active: true, compatible_models: [],
}

function toForm(part) {
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).map((name) => [name, part[name]])),
    price: String(part.price),
    stock: String(part.stock),
    category: String(part.category),
    manufacturer: String(part.manufacturer),
    description: part.description ?? '',
  }
}

function validate(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Введите название.'
  if (!form.article.trim()) errors.article = 'Введите артикул.'
  if (!(Number(form.price) > 0)) errors.price = 'Цена — положительное число.'
  if (!/^\d+$/.test(form.stock)) errors.stock = 'Остаток — целое число от 0.'
  if (!form.category) errors.category = 'Выберите категорию.'
  if (!form.manufacturer) errors.manufacturer = 'Выберите производителя.'
  if (!form.is_universal && form.compatible_models.length === 0) {
    errors.compatible_models = 'Отметьте модели или сделайте запчасть универсальной.'
  }
  return errors
}

// Форма загружается, когда есть справочники и (при редактировании) сама запчасть
function StaffPartFormPage() {
  const { id } = useParams()
  const loaded = useFetch(
    () =>
      Promise.all([
        api.fetchCategories(),
        api.fetchManufacturers(),
        api.fetchCarModels(),
        id ? api.fetchStaffPart(id) : Promise.resolve(null),
      ]),
    id ?? 'new',
  )
  useDocumentTitle(id ? 'Редактирование запчасти' : 'Новая запчасть')

  if (loaded.status === 'loading') return <Loading />
  if (loaded.status === 'error') return <ErrorMessage error={loaded.error} onRetry={loaded.reload} />
  const [categories, manufacturers, carModels, part] = loaded.data
  return (
    <PartForm key={id ?? 'new'} part={part} categories={categories}
      manufacturers={manufacturers} carModels={carModels} />
  )
}

function PartForm({ part, categories, manufacturers, carModels }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(() => (part ? toForm(part) : EMPTY))
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [sending, setSending] = useState(false)

  // превью выбранного фото: временный адрес освобождаем, когда файл сменился или форма закрыта
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function change(event) {
    const { name, type, value, checked } = event.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  function toggleModel(modelId) {
    const selected = form.compatible_models
    setForm({
      ...form,
      compatible_models: selected.includes(modelId)
        ? selected.filter((item) => item !== modelId)
        : [...selected, modelId],
    })
  }

  function chooseFile(event) {
    const chosen = event.target.files[0] ?? null
    if (chosen && !chosen.type.startsWith('image/')) {
      setErrors({ ...errors, image: 'Выберите файл изображения.' })
      return
    }
    setErrors({ ...errors, image: undefined })
    setFile(chosen)
  }

  async function submit(event) {
    event.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    // FormData: обычные поля строками, модели — повтором ключа, фото — файлом
    const data = new FormData()
    for (const [name, value] of Object.entries(form)) {
      if (name === 'compatible_models') {
        value.forEach((modelId) => data.append(name, modelId))
      } else if (!(name === 'slug' && value === '')) {
        data.append(name, typeof value === 'boolean' ? String(value) : value)
      }
    }
    if (file) data.append('image', file)

    setSending(true)
    setServerError(null)
    try {
      const saved = await api.saveStaffPart(part?.id, data)
      navigate('/staff/parts', { state: { saved: saved.name } })
    } catch (error) {
      const { fields, rest } = splitServerErrors(error, FIELDS)
      setErrors(fields)
      setServerError(rest)
      setSending(false)
    }
  }

  const byMake = Map.groupBy(carModels, (model) => model.make)

  return (
    <form className="form card" onSubmit={submit} noValidate>
      <p>
        <Link to="/staff/parts">← Все запчасти</Link>
      </p>
      <h1>{part ? `Запчасть ${part.article}` : 'Новая запчасть'}</h1>
      {serverError && (
        <p className="alert" role="alert">
          {serverError}
        </p>
      )}
      <div className="row">
        <Field label="Название" name="name" value={form.name} onChange={change} error={errors.name} />
        <Field label="Артикул" name="article" value={form.article} onChange={change}
          error={errors.article} />
      </div>
      <Field label="Адрес в каталоге (slug)" name="slug" value={form.slug} onChange={change}
        error={errors.slug} hint="Можно не заполнять — построим из артикула" />
      <Field label="Описание" error={errors.description}>
        <textarea name="description" rows="4" value={form.description} onChange={change} />
      </Field>
      <div className="row">
        <Field label="Цена, ₽" name="price" type="number" min="0" step="0.01" value={form.price}
          onChange={change} error={errors.price} />
        <Field label="Остаток, шт." name="stock" type="number" min="0" value={form.stock}
          onChange={change} error={errors.stock} />
      </div>
      <div className="row">
        <Field label="Категория" error={errors.category}>
          <select name="category" value={form.category} onChange={change}>
            <option value="">Выберите</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Производитель" error={errors.manufacturer}>
          <select name="manufacturer" value={form.manufacturer} onChange={change}>
            <option value="">Выберите</option>
            {manufacturers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="photo-row">
        <PartImage src={preview ?? part?.image} alt="Фото запчасти" className="thumb large-thumb" />
        <Field label="Фото" error={errors.image}>
          <input type="file" accept="image/*" onChange={chooseFile} />
        </Field>
      </div>

      <label className="checkbox">
        <input type="checkbox" name="is_active" checked={form.is_active} onChange={change} />
        Показывать на витрине
      </label>
      <label className="checkbox">
        <input type="checkbox" name="is_universal" checked={form.is_universal} onChange={change} />
        Универсальная (подходит к любой машине)
      </label>

      {!form.is_universal && (
        <fieldset className="models">
          <legend>Совместимые модели</legend>
          {[...byMake.entries()].map(([make, models]) => (
            <div key={make}>
              <strong>{make}</strong>
              {models.map((model) => (
                <label key={model.id} className="checkbox">
                  <input type="checkbox" checked={form.compatible_models.includes(model.id)}
                    onChange={() => toggleModel(model.id)} />
                  {model.name} ({model.year_from}–{model.year_to})
                </label>
              ))}
            </div>
          ))}
          {errors.compatible_models && <small className="error">{errors.compatible_models}</small>}
        </fieldset>
      )}

      <button type="submit" className="button primary" disabled={sending}>
        {sending ? 'Сохраняем…' : 'Сохранить'}
      </button>
    </form>
  )
}

export default StaffPartFormPage
