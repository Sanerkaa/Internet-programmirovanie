import { Component } from 'react'
import { Link } from 'react-router'

// Граница ошибок каркаса: ошибка отрисовки в одной странице показывает сообщение,
// а не белый экран. Ошибки в обработчиках и запросах страницы обрабатывают сами.
class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Ошибка в компоненте', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="message" role="alert">
          <h1>Что-то пошло не так</h1>
          <p>На странице произошла ошибка. Попробуйте обновить её или вернитесь на главную.</p>
          <Link to="/" className="button" reloadDocument>
            На главную
          </Link>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary
