import { useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Login from "./components/Login";
import Register from "./components/Register";
import Vote from "./components/Vote";
import Result from "./components/Result";
import AdminPanel from "./components/AdminPanel";

function App() {
  const [token, setToken] = useState(null);
  const [role, setRole] = useState(null);
  const [view, setView] = useState("login"); // "login" | "register"

  if (!token) {
    if (view === "register") {
      return (
        <Register onRegistered={() => setView("login")} />
      );
    }
    return (
      <Login
        setToken={setToken}
        setRole={setRole}
        onShowRegister={() => setView("register")}
      />
    );
  }

  return (
    <Router>
      <Routes>
        {role === "ADMIN" && <Route path="/" element={<AdminPanel token={token} />} />}
        {role === "VOTER" && <Route path="/" element={<Vote token={token} />} />}
        <Route path="/results" element={<Result token={token} />} />
      </Routes>
    </Router>
  );
}

export default App;
