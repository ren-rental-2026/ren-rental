import { Component } from "react";
import ApiErrorScreen from "./ApiErrorScreen.jsx";

export default class AppErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed)
      return (
        <ApiErrorScreen
          blocking
          error={{ status: 500 }}
          onRetry={() => window.location.reload()}
          onBack={() => window.location.assign("/")}
        />
      );
    return this.props.children;
  }
}
