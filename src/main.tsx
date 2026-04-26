import React from "react";
import ReactDOM from "react-dom/client";
import { DashboardView } from "./views/dashboard/DashboardView";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DashboardView />
  </React.StrictMode>
);
