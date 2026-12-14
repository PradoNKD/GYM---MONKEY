import { useState } from "react";
import "./App.css";
import { AdminScreen } from "./AdminScreen";
import { AuthProvider, useAuth } from "./AuthContext";
import { AuthScreen } from "./AuthScreen";
import { InstallPrompt } from "./InstallPrompt";
import { PontoScreen } from "./PontoScreen";

function AppContent() {
  const { token, user, pronto } = useAuth();
  const [view, setView] = useState<"ponto" | "admin">("ponto");

  // Enquanto le a sessao guardada (fracao de segundo, ou a renovacao do token
  // se ele venceu), nao mostra nada: mostrar o login e trocar logo depois pela
  // tela principal pareceria que o app esqueceu a pessoa.
  if (!pronto) return null;
  if (!token) return <AuthScreen />;

  const ehSupervisor = user?.role === "SUPERVISOR";

  if (view === "admin" && ehSupervisor) {
    return <AdminScreen onBack={() => setView("ponto")} />;
  }

  return (
    <PontoScreen onOpenAdmin={ehSupervisor ? () => setView("admin") : undefined} />
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
      <InstallPrompt />
    </AuthProvider>
  );
}

export default App;
