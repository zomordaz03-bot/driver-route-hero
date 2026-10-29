import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, FlatList, I18nManager, Linking, Pressable, RefreshControl,
  StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import {
  acceptOrder, activeOrders, availableOrders, getToken, login, logout,
  rejectOrder, sendLocation, setAvailability, type Order,
} from "./api";

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

const C = { blue: "#1E5BD8", ink: "#0F172A", muted: "#64748B", bg: "#F5F7FB", card: "#FFFFFF", red: "#DC2626", green: "#16A34A" };
// Same published legal pages as the web / Capacitor driver app.
const DRIVER_PRIVACY_URL = "https://www.aho-eg.com/privacy/driver";
const DRIVER_TERMS_URL = "https://www.aho-eg.com/terms";

export default function App() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { getToken().then((t) => { setSignedIn(!!t); setReady(true); }); }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={s.root}>
        {!ready ? <ActivityIndicator style={{ flex: 1 }} color={C.blue} />
          : signedIn ? <Home onLogout={() => setSignedIn(false)} />
          : <Login onDone={() => setSignedIn(true)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try { await login(email, password); onDone(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <View style={s.pad}>
      <Text style={s.brand}>AHO Driver</Text>
      <Text style={s.h1}>الدخول إلى حسابك</Text>
      <TextInput style={s.input} placeholder="البريد الإلكتروني" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder="كلمة المرور" secureTextEntry
        value={password} onChangeText={setPassword} />
      {error && <Text style={s.error}>{error}</Text>}
      <Pressable style={[s.btn, busy && { opacity: 0.6 }]} disabled={busy} onPress={submit}>
        <Text style={s.btnText}>{busy ? "جارٍ الدخول…" : "دخول"}</Text>
      </Pressable>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 10 }}>
        <Pressable onPress={() => Linking.openURL(DRIVER_PRIVACY_URL)}>
          <Text style={[s.muted, { fontSize: 13 }]}>سياسة الخصوصية</Text>
        </Pressable>
        <Text style={[s.muted, { fontSize: 13 }]} aria-hidden="true">·</Text>
        <Pressable onPress={() => Linking.openURL(DRIVER_TERMS_URL)}>
          <Text style={[s.muted, { fontSize: 13 }]}>شروط الاستخدام</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Home({ onLogout }: { onLogout: () => void }) {
  const [online, setOnline] = useState(false);
  const [offers, setOffers] = useState<Order[]>([]);
  const [active, setActive] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [a, o] = await Promise.all([activeOrders(), online ? availableOrders() : Promise.resolve([])]);
      setActive(a); setOffers(a.length ? [] : o);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [online]);

  useEffect(() => { refresh(); const t = setInterval(refresh, 10000); return () => clearInterval(t); }, [refresh]);

  // Live location while online, so the customer can track the rider.
  useEffect(() => {
    if (!online) return;
    let sub: Location.LocationSubscription | undefined;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 25 },
        (p) => sendLocation(p.coords.latitude, p.coords.longitude, active[0]?.id),
      );
    })();
    return () => sub?.remove();
  }, [online, active]);

  const toggle = async (v: boolean) => {
    try { await setAvailability(v); setOnline(v); } catch (e) { setError((e as Error).message); }
  };
  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch (e) { setError((e as Error).message); }
    refresh();
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.h1}>{online ? "متاح لاستلام الطلبات" : "غير متاح"}</Text>
        <Switch value={online} onValueChange={toggle} trackColor={{ true: C.blue }} />
      </View>
      {error && <Text style={[s.error, { paddingHorizontal: 16 }]}>{error}</Text>}
      <FlatList
        contentContainerStyle={{ padding: 16, gap: 12 }}
        data={active.length ? active : offers}
        keyExtractor={(o) => o.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
        ListHeaderComponent={<Text style={s.section}>{active.length ? "طلب نشط" : "الطلبات المتاحة"}</Text>}
        ListEmptyComponent={<Text style={s.muted}>{online ? "لا توجد طلبات حاليًا" : "فعّل الإتاحة لاستقبال الطلبات"}</Text>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={s.cardTitle}>#{item.code ?? item.id.slice(-6)}</Text>
            <Text style={s.muted}>من: {item.pickup?.name ?? item.pickup?.address ?? "—"}</Text>
            <Text style={s.muted}>إلى: {item.dropoff?.address ?? item.dropoff?.name ?? "—"}</Text>
            <Text style={s.fee}>{item.fee ?? 0} ج.م · {item.paymentMethod === "cash" ? "كاش" : "مدفوع"}</Text>
            {!active.length && (
              <View style={s.row}>
                <Pressable style={[s.btn, { flex: 1 }]} onPress={() => act(() => acceptOrder(item.id))}>
                  <Text style={s.btnText}>قبول</Text>
                </Pressable>
                <Pressable style={[s.btn, s.btnGhost, { flex: 1 }]} onPress={() => act(() => rejectOrder(item.id))}>
                  <Text style={[s.btnText, { color: C.red }]}>رفض</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      />
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: 16 }}>
        <Pressable onPress={() => Linking.openURL(DRIVER_PRIVACY_URL)}>
          <Text style={[s.muted, { fontSize: 13 }]}>سياسة الخصوصية</Text>
        </Pressable>
        <Text style={[s.muted, { fontSize: 13 }]} aria-hidden="true">·</Text>
        <Pressable onPress={() => Linking.openURL(DRIVER_TERMS_URL)}>
          <Text style={[s.muted, { fontSize: 13 }]}>شروط الاستخدام</Text>
        </Pressable>
      </View>
      <Pressable onPress={async () => { await logout(); onLogout(); }} style={{ padding: 16 }}>
        <Text style={[s.muted, { textAlign: "center" }]}>تسجيل الخروج</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { flex: 1, padding: 24, justifyContent: "center", gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" },
  brand: { color: C.blue, fontSize: 28, fontWeight: "800", textAlign: "center" },
  h1: { color: C.ink, fontSize: 20, fontWeight: "700" },
  input: { backgroundColor: C.card, borderRadius: 12, padding: 14, fontSize: 16, textAlign: "right", borderWidth: 1, borderColor: "#E2E8F0" },
  btn: { backgroundColor: C.blue, borderRadius: 12, padding: 14, alignItems: "center" },
  btnGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: C.red },
  btnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
  error: { color: C.red },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, backgroundColor: C.card },
  section: { color: C.ink, fontWeight: "700", fontSize: 16, marginBottom: 4 },
  muted: { color: C.muted },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 6 },
  cardTitle: { color: C.ink, fontWeight: "700", fontSize: 16 },
  fee: { color: C.green, fontWeight: "700" },
  row: { flexDirection: "row", gap: 8, marginTop: 8 },
});
