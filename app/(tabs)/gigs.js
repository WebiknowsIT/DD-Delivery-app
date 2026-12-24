import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import CommonHeader from "../../src/components/common/stackHeader";
import { Colors, fontStyle, Radius } from "../../src/theme";
import { useGigsStore } from "../../src/store/gigsStore";
/* ICONS */
import BreakFastIcon from "../../assets/png/breakfast.png";
import LunchIcon from "../../assets/png/lunch.png";
import SnaksIcon from "../../assets/png/snaks.png";
import DinnerIcon from "../../assets/png/dinner.png";
import NightFoodIcon from "../../assets/png/night-food.png";
import CancleIcon from "../../assets/png/cancle.png";
import Toast from "react-native-toast-message";
import ConfirmModal from "../../src/components/ui/ConfirmModel";
import { useScreenRefresh } from "../../src/hooks/useSmartRefresh";
import { fs } from "../../src/utils/scale";
import { useTranslation } from "react-i18next";

/* ---------- HELPERS ---------- */

const formatTime = (t) => {
  let h = parseInt(t.split(":")[0]);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}${ampm}`;
};

const formatRange = (s, e) => `${formatTime(s)} - ${formatTime(e)}`;

const getType = (h) => {
  if (h >= 6 && h < 10) return "Breakfast";
  if (h >= 10 && h < 14) return "Lunch";
  if (h >= 14 && h < 18) return "Snacks";
  if (h >= 18 && h < 22) return "Dinner";
  return "Midnight";
};

/* ---------- MAIN ---------- */

const GigsScreen = () => {
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const columns = screenWidth >= 720 ? 3 : screenWidth >= 380 ? 2 : 1;
  const cardWidth =
    (screenWidth - 60 - (columns - 1) * 10) / columns;
  const { slots, myBookings, getSlots, getMyBookings, bookSlot, cancelSlot } =
    useGigsStore();
  const [selected, setSelected] = useState(null);
  const [cancelModal, setCancelModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const today = new Date().toISOString().split("T")[0];
  const currentHour = new Date().getHours();

  const fetchData = async () => {
    await Promise.all([getSlots(today), getMyBookings()]);
  };

  const { loading, refreshing, onRefresh } = useScreenRefresh({
    fetchFn: fetchData,
  });

  /* BOOKED CHECK (NEW STRUCTURE FIX) */
  const isBooked = (slot) =>
    myBookings.some(
      (b) =>
        b.start_time === slot.start_time &&
        b.status === "booked" &&
        b.end_time === slot.end_time &&
        b.date === slot.date,
    );

  /* GROUP */
  const grouped = useMemo(() => {
    const map = {
      Breakfast: [],
      Lunch: [],
      Snacks: [],
      Dinner: [],
      Midnight: [],
    };

    slots.forEach((s) => {
      const h = parseInt(s.start_time);
      map[getType(h)].push(s);
    });

    return map;
  }, [slots]);

  /* ACTIONS */

  const handleBook = async () => {
    try {
      const res = await bookSlot(selected);
      setSelected(null);
      console.log("Booking response:", res); // Debug log
      Toast.show({
        type: "success",
        text1: t("gigs_booking_success"),
      });
      onRefresh();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: error.message || t("gigs_booking_failed"),
      });
    }
  };

  const handleCancel = async () => {
    if (!selectedBooking) return;

    try {
      await cancelSlot(selectedBooking.id);

      setCancelModal(false);
      setSelectedBooking(null);

      Toast.show({
        type: "success",
        text1: t("gigs_cancelled_success"),
      });

      onRefresh();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: error.message || t("gigs_cancel_failed"),
      });
    }
  };

  const getBookingState = (booking) => {
    const now = new Date();

    const bookingEnd = new Date(`${booking.date}T${booking.end_time}`);

    if (booking.status === "cancelled") return "cancelled";

    if (bookingEnd < now) return "completed";

    return "active";
  };

  const hasBookingForDay = (date) => {
    const now = new Date();

    return myBookings.some((b) => {
      const bookingEnd = new Date(`${b.date}T${b.end_time}`);

      return (
        b.status === "booked" && // only active
        bookingEnd > now && // not expired
        b.date === date // same day
      );
    });
  };
  return (
    <GradientScreen>
      <CommonHeader title={t("gigs_title")} />

      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {Object.entries(grouped).map(([title, list]) => (
            <Section
              key={title}
              title={t(`gigs_${title.toLowerCase()}`)}
              icon={getIcon(title)}
            >
              {list.length === 0 ? (
                <Text style={styles.emptyText}>
                  {t("gigs_slots_available_soon")}
                </Text>
              ) : (
                <SlotGrid
                  slots={list}
                  t={t}
                  cardWidth={cardWidth}
                  {...{
                    selected,
                    setSelected,
                    currentHour,
                    isBooked,
                    handleCancel,
                    hasBookingForDay,
                  }}
                />
              )}
            </Section>
          ))}

          {/* 🔻 MY BOOKINGS (UPDATED UI) */}
          {myBookings.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t("gigs_my_bookings")}</Text>

              {myBookings.map((b) => {
                const state = getBookingState(b);

                let statusText = "";
                let statusColor = "#6B7280";

                if (state === "completed") {
                  statusText = t("gigs_completed");
                  statusColor = "#16A34A";
                } else if (state === "cancelled") {
                  statusText = t("gigs_cancelled");
                  statusColor = "#DC2626";
                } else {
                  statusText = t("gigs_active");
                  statusColor = "#2563EB";
                }

                return (
                  <View key={b.id} style={styles.bookingCard}>
                    <View>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          marginBottom: 4,
                        }}
                      >
                        <Text style={styles.bookingSub}>{b.date}</Text>
                        <Text
                          style={{
                            fontSize: fs(11),
                            color: statusColor,
                            marginTop: 4,
                            backgroundColor: `${statusColor}33`, // 20% opacity
                            padding: 4,
                            borderRadius: 6,
                            alignSelf: "flex-start",
                          }}
                        >
                          {statusText}
                        </Text>
                      </View>
                      <Text style={styles.bookingTime}>
                        {formatRange(b.start_time, b.end_time)}
                      </Text>
                    </View>

                    {/* ✅ ONLY show delete if active */}
                    {state === "active" && (
                      <TouchableOpacity
                        style={{
                          backgroundColor: "#ffdddd",
                          padding: 8,
                          borderRadius: Radius.round,
                        }}
                        onPress={() => {
                          setSelectedBooking(b);
                          setCancelModal(true);
                        }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={20}
                          color="#ff0303"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* CTA */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            disabled={!selected}
            style={[styles.bookBtn, !selected && { opacity: 0.5 }]}
            onPress={handleBook}
          >
            <Text style={styles.bookText}>{t("gigs_confirm_slot")}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ConfirmModal
        visible={cancelModal}
        image={CancleIcon}
        title={t("gigs_cancel_booking_title")}
        description={t("gigs_cancel_booking_message")}
        cancelText={t("gigs_keep_slot")}
        confirmText={t("gigs_yes_cancel")}
        confirmColor={Colors.brandRed}
        onCancel={() => {
          setCancelModal(false);
          setSelectedBooking(null);
        }}
        onConfirm={handleCancel}
      />
    </GradientScreen>
  );
};

export default GigsScreen;

/* ---------- SLOT GRID ---------- */

const SlotGrid = ({
  slots,
  t,
  cardWidth,
  selected,
  setSelected,
  currentHour,
  isBooked,
  handleCancel,
  hasBookingForDay,
}) => {
  return (
    <View style={styles.grid}>
      {slots.map((slot) => {
        const start = parseInt(slot.start_time);
        const end = parseInt(slot.end_time);
        const hasDayBooking = hasBookingForDay(slot.date);
        const isPast = end <= currentHour;
        const isFull = slot.available === 0;
        const booked = isBooked(slot);
        const percent =
          slot.slot_limit > 0 ? slot.booked_count / slot.slot_limit : 0;
        let tag = "gigs_available";
        let color = "green";

        if (booked) {
          tag = "gigs_booked";
          color = "#2563EB";
        } else if (isFull) {
          tag = "gigs_full";
          color = "#DC2626";
        } else if (isPast) {
          tag = "gigs_closed";
          color = "#9CA3AF";
        } else if (percent > 0.7) {
          tag = "gigs_filling_fast";
          color = "#F59E0B";
        }

        return (
          <View key={slot.id} style={[styles.slotCard, { width: cardWidth }]}>
            {/* TOP */}
            <View style={styles.rowBetween}>
              <Text style={styles.slotTime}>
                {formatRange(slot.start_time, slot.end_time)}
              </Text>

              <View style={[styles.tag, { backgroundColor: color }]}>
                <Text style={styles.tagText}>{t(tag)}</Text>
              </View>
            </View>

            {/* COUNT */}
            <Text style={styles.countText}>
              {t("gigs_booked_count", {
                count: slot.booked_count,
                limit: slot.slot_limit,
              })}
            </Text>

            {/* PROGRESS */}
            <View style={styles.progressBg}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${percent * 100}%`, backgroundColor: color },
                ]}
              />
            </View>

            {/* ACTION */}
            {!booked && !isFull && !isPast && !hasDayBooking && (
              <TouchableOpacity
                style={styles.selectBtn}
                onPress={() => setSelected(slot.id)}
              >
                <Text style={styles.selectText}>{t("gigs_book")}</Text>
              </TouchableOpacity>
            )}

            {!booked && hasDayBooking && (
              <Text
                style={{
                  fontSize: fs(11),
                  color: "#727272",
                  marginTop: 8,
                  backgroundColor: "#e8e8e8",
                  padding: 4,
                  borderRadius: 6,
                  textAlign: "center",
                  fontStyle: "italic",
                }}
              >
                {t("gigs_booking_done_today")}
              </Text>
            )}
            {/* {booked && (
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => handleCancel(slot)}
              >
                <Ionicons name="close" size={14} color="#fff" />
              </TouchableOpacity>
            )} */}
          </View>
        );
      })}
    </View>
  );
};

/* ---------- SECTION ---------- */

const Section = ({ title, icon, children }) => (
  <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <Image source={icon} style={styles.icon} resizeMode="contain" />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    {children}
  </View>
);

const getIcon = (t) => {
  if (t === "Breakfast") return BreakFastIcon;
  if (t === "Lunch") return LunchIcon;
  if (t === "Snacks") return SnaksIcon;
  if (t === "Dinner") return DinnerIcon;
  return NightFoodIcon;
};

/* ---------- STYLES ---------- */

const styles = StyleSheet.create({
  section: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },

  icon: {
    width: 32,
    height: 32,
    marginRight: 8,
  },

  sectionTitle: { fontSize: fs(15), fontFamily: fontStyle.semiBold },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },

  slotCard: {
    marginBottom: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#F9FAFB",
  },

  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  slotTime: { fontSize: fs(13), fontFamily: fontStyle.semiBold },

  countText: { fontSize: fs(11), color: "#6B7280", marginTop: 4 },

  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },

  tagText: { fontSize: fs(10), color: "#fff", fontWeight: "600" },

  progressBg: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 6,
    marginTop: 6,
  },

  progressFill: { height: "100%", borderRadius: 6 },

  selectBtn: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    padding: 6,
    borderRadius: 6,
    alignItems: "center",
  },

  selectText: { fontSize: fs(11), color: "#fff", fontWeight: "600" },

  cancelBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "#DC2626",
    padding: 4,
    borderRadius: 10,
  },

  bookingCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    backgroundColor: "#F9FAFB",
    padding: 10,
    borderRadius: 10,
  },

  bookingTime: { fontSize: fs(13), fontFamily: fontStyle.semiBold },

  bookingSub: {
    fontSize: fs(11),
    color: "#000000",
    backgroundColor: "#e7e7e7",
    padding: 4,
    borderRadius: 6,
    marginTop: 4,
    alignSelf: "flex-start",
  },

  emptyText: { fontSize: fs(12), color: "#9CA3AF" },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    paddingHorizontal: 16,
    backgroundColor: Colors.textLight,
  },

  bookBtn: {
    backgroundColor: Colors.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },

  bookText: { color: "#fff" },
  statusBadge: {
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
});
