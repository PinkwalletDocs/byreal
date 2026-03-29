import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { error: Error | null; info: string | null }

export class RootErrorBoundary extends Component<Props, State> {
  state: State = { error: null, info: null }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info)
    this.setState({ info: info.componentStack ?? null })
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: 24,
            fontFamily: 'system-ui,sans-serif',
            maxWidth: 640,
            margin: '40px auto',
            color: '#111',
          }}
        >
          <h1 style={{ fontSize: 18, marginBottom: 12 }}>页面加载出错</h1>
          <p style={{ fontSize: 14, color: '#444', marginBottom: 16 }}>
            请打开浏览器开发者工具 (F12) → Console 查看完整报错。常见原因：需通过{' '}
            <code>npm run dev</code> 访问本地开发地址，不要直接双击打开磁盘上的 html 文件。
          </p>
          <pre
            style={{
              fontSize: 12,
              background: '#f4f4f5',
              padding: 12,
              borderRadius: 8,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {this.state.error.message}
            {'\n\n'}
            {this.state.error.stack}
            {this.state.info ? `\n\n${this.state.info}` : ''}
          </pre>
        </div>
      )
    }
    return this.props.children
  }
}
