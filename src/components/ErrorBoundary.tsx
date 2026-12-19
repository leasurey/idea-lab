import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, message: error instanceof Error ? error.message : '未知错误' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('IDEA LAB runtime error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fatal-screen">
          <div className="fatal-card">
            <div className="eyebrow">SYSTEM RECOVERY</div>
            <h1>实验室遇到了一次意外中断</h1>
            <p>你的进度已保存在本地。可以刷新页面重新接入研究所。</p>
            <pre>{this.state.message}</pre>
            <div className="fatal-actions">
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                <RefreshCw size={16} /> 重新载入
              </button>
              <a className="btn btn-ghost" href="#/">
                返回大厅
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
