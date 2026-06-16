import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { Layout } from "@/components/Layout";
import { TrialGate, TrialBanner } from "@/components/TrialGate";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import DashboardPage from "@/pages/dashboard";
import OrdersPage from "@/pages/orders";
import CreateOrderPage from "@/pages/create-order";
import CustomersPage from "@/pages/customers";
import InvoicesPage from "@/pages/invoices";
import StaffPage from "@/pages/staff";
import InventoryPage from "@/pages/inventory";
import MeasurementPage from "@/pages/measurement";
import MeasurementsPage from "@/pages/measurements";
import TailorPage from "@/pages/tailor";
import ReceptionistPage from "@/pages/receptionist";
import PricingPage from "@/pages/pricing";
import TrackPage from "@/pages/track";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function AuthenticatedRoutes() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";

  // Receptionist gets a locked-down view: only Front Desk + Billing
  if (isReceptionist) {
    return (
      <Layout>
        <Switch>
          <Route path="/" component={() => <Redirect to="/receptionist" />} />
          <Route path="/receptionist" component={ReceptionistPage} />
          <Route path="/orders" component={CreateOrderPage} />
          <Route path="/invoices" component={InvoicesPage} />
          <Route component={() => <Redirect to="/receptionist" />} />
        </Switch>
      </Layout>
    );
  }

  return (
    <Layout>
      <Switch>
        {/* Non-owner staff land on their jobs page, not the revenue dashboard */}
        <Route path="/">
          {isOwner ? <DashboardPage /> : <Redirect to="/tailor" />}
        </Route>
        <Route path="/orders" component={CreateOrderPage} />
        <Route path="/production" component={OrdersPage} />
        <Route path="/measurements" component={MeasurementsPage} />
        <Route path="/tailor" component={TailorPage} />
        <Route path="/receptionist" component={ReceptionistPage} />
        {/* Owner-only routes — redirect staff away */}
        <Route path="/customers/:id/measure">
          {(params: { id?: string }) =>
            isOwner
              ? <MeasurementPage id={parseInt(params?.id ?? "0")} />
              : <Redirect to="/production" />
          }
        </Route>
        <Route path="/customers">
          {isOwner ? <CustomersPage /> : <Redirect to="/production" />}
        </Route>
        <Route path="/invoices">
          {isOwner ? <InvoicesPage /> : <Redirect to="/production" />}
        </Route>
        <Route path="/staff">
          {isOwner ? <StaffPage /> : <Redirect to="/production" />}
        </Route>
        <Route path="/inventory">
          {isOwner ? <InventoryPage /> : <Redirect to="/production" />}
        </Route>
        <Route path="/pricing">
          {isOwner ? <PricingPage /> : <Redirect to="/production" />}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-10 h-10 rounded-xl bg-primary mx-auto mb-3 animate-pulse" />
          <p className="text-muted-foreground text-sm">Loading StitchFlow…</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      {/* Public route — no auth required */}
      <Route path="/track/:orderNumber" component={TrackPage} />
      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <LoginPage />}
      </Route>
      <Route path="/register">
        {isAuthenticated ? <Redirect to="/" /> : <RegisterPage />}
      </Route>
      <Route>
        {isAuthenticated
          ? <TrialGate><TrialBanner /><AuthenticatedRoutes /></TrialGate>
          : <Redirect to="/login" />}
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppRoutes />
          </WouterRouter>
        </AuthProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
