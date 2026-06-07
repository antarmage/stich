import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useRegisterTenant } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Scissors, Store, User, Mail, Lock, Phone } from "lucide-react";

export default function RegisterPage() {
  const [, navigate] = useLocation();
  const { login } = useAuth();
  const [form, setForm] = useState({
    shopName: "",
    ownerName: "",
    email: "",
    password: "",
    phone: "",
  });
  const [error, setError] = useState("");

  const { mutate, isPending } = useRegisterTenant({
    mutation: {
      onSuccess: (data) => {
        login(data.token, data.user);
        navigate("/");
      },
      onError: (err: unknown) => {
        const msg = (err as { message?: string })?.message;
        setError(msg ?? "Registration failed. Please try again.");
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    mutate({ data: form });
  };

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center mb-4 shadow-md">
            <Scissors size={22} className="text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">StitchFlow</h1>
          <p className="text-muted-foreground text-sm mt-1">Set up your boutique in minutes</p>
        </div>

        <Card className="shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Create your shop</CardTitle>
            <CardDescription>Enter your boutique details to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="shopName" className="flex items-center gap-1.5">
                  <Store size={13} /> Shop name
                </Label>
                <Input
                  id="shopName"
                  placeholder="Priya's Boutique"
                  value={form.shopName}
                  onChange={set("shopName")}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ownerName" className="flex items-center gap-1.5">
                  <User size={13} /> Your name
                </Label>
                <Input
                  id="ownerName"
                  placeholder="Priya Sharma"
                  value={form.ownerName}
                  onChange={set("ownerName")}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-1.5">
                    <Phone size={13} /> Phone
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={form.phone}
                    onChange={set("phone")}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-email" className="flex items-center gap-1.5">
                    <Mail size={13} /> Email
                  </Label>
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="you@shop.com"
                    value={form.email}
                    onChange={set("email")}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reg-password" className="flex items-center gap-1.5">
                  <Lock size={13} /> Password
                </Label>
                <Input
                  id="reg-password"
                  type="password"
                  placeholder="Create a secure password"
                  value={form.password}
                  onChange={set("password")}
                  required
                  minLength={6}
                />
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>
              )}

              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? "Creating shop…" : "Create shop & continue"}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-accent font-medium hover:underline">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
