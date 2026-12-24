import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import CommonHeader from "../../src/components/common/stackHeader";
import { Colors, fontStyle } from "../../src/theme";
import { router } from "expo-router";
import { fs } from "../../src/utils/scale";
import { useTranslation } from "react-i18next";

/* -------------------------------------------------
   TEMPORARY DATA
   Replace with your earnings API response.
------------------------------------------------- */

const earningsData = [
  {
    id: "1",
    orderId: "#ORD10245",
    customer: "Rahul Sharma",
    earning: 85,
    deliveredAt: "2026-05-13T10:30:00",
    status: "Delivered",
  },
  {
    id: "2",
    orderId: "#ORD10246",
    customer: "Aman Verma",
    earning: 120,
    deliveredAt: "2026-05-13T11:15:00",
    status: "Delivered",
  },
  {
    id: "3",
    orderId: "#ORD10247",
    customer: "Priya Singh",
    earning: 95,
    deliveredAt: "2026-05-12T12:05:00",
    status: "Delivered",
  },
  {
    id: "4",
    orderId: "#ORD10248",
    customer: "Vikas Patel",
    earning: 140,
    deliveredAt: "2026-05-11T13:20:00",
    status: "Delivered",
  },
  {
    id: "5",
    orderId: "#ORD10249",
    customer: "Neha Gupta",
    earning: 110,
    deliveredAt: "2026-05-10T14:05:00",
    status: "Delivered",
  },
];

const FILTERS = [
  { labelKey: "earnings_today", value: "today" },
  { labelKey: "earnings_yesterday", value: "yesterday" },
  { labelKey: "earnings_last_7_days", value: "7days" },
  { labelKey: "earnings_last_30_days", value: "30days" },
  { labelKey: "earnings_custom_date", value: "custom" },
  { labelKey: "earnings_all_time", value: "all" },
];

const formatDate = (dateString, locale) => {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (dateString, locale) => {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const formatCurrency = (amount, locale) =>
  `₹${Number(amount || 0).toLocaleString(locale)}`;

const startOfDay = (date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

const EarningsScreen = () => {
  const { t, i18n } = useTranslation();
  const locale =
    {
      en: "en-IN",
      hi: "hi-IN",
      mr: "mr-IN",
      or: "or-IN",
      ta: "ta-IN",
    }[i18n.resolvedLanguage] || "en-IN";
  const [selectedFilter, setSelectedFilter] = useState("7days");
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [customDate, setCustomDate] = useState(new Date());
  const [datePickerVisible, setDatePickerVisible] = useState(false);

  const selectedLabel =
    t(
      FILTERS.find((filter) => filter.value === selectedFilter)?.labelKey ||
        "earnings_last_7_days",
    );

  const filteredEarnings = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);

    return earningsData
      .filter((item) => {
        const deliveredDate = new Date(item.deliveredAt);

        if (Number.isNaN(deliveredDate.getTime())) return false;

        switch (selectedFilter) {
          case "today":
            return deliveredDate >= today && deliveredDate <= now;

          case "yesterday": {
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);

            return deliveredDate >= yesterday && deliveredDate < today;
          }

          case "7days": {
            const start = new Date(today);
            start.setDate(start.getDate() - 6);

            return deliveredDate >= start && deliveredDate <= now;
          }

          case "30days": {
            const start = new Date(today);
            start.setDate(start.getDate() - 29);

            return deliveredDate >= start && deliveredDate <= now;
          }

          case "custom": {
            const start = startOfDay(customDate);
            const end = new Date(start);
            end.setDate(end.getDate() + 1);

            return deliveredDate >= start && deliveredDate < end;
          }

          case "all":
          default:
            return true;
        }
      })
      .sort(
        (a, b) =>
          new Date(b.deliveredAt).getTime() - new Date(a.deliveredAt).getTime(),
      );
  }, [selectedFilter, customDate]);

  const totalEarnings = useMemo(
    () =>
      filteredEarnings.reduce(
        (total, item) => total + Number(item.earning || 0),
        0,
      ),
    [filteredEarnings],
  );

  const handleFilterSelect = (value) => {
    setDropdownVisible(false);

    if (value === "custom") {
      setDatePickerVisible(true);
      return;
    }

    setSelectedFilter(value);
  };

  const renderItem = ({ item }) => (
    <View style={styles.orderCard}>
      <View style={styles.cardTop}>
        <View style={styles.orderDetails}>
          <Text style={styles.orderId}>{item.orderId}</Text>

          <Text style={styles.customerName} numberOfLines={1}>
            {item.customer}
          </Text>
        </View>

        <View style={styles.feeContainer}>
          <Text style={styles.feeLabel}>Delivery fee</Text>
          <Text style={styles.feeAmount}>
            {formatCurrency(item.earning, locale)}
          </Text>
        </View>
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.cardBottom}>
        <View style={styles.dateTime}>
          <Ionicons name="calendar-outline" size={15} color="#64748B" />

          <Text style={styles.dateText}>
            {formatDate(item.deliveredAt, locale)}
          </Text>

          <View style={styles.timeDivider} />

          <Ionicons name="time-outline" size={15} color="#64748B" />

          <Text style={styles.dateText}>
            {formatTime(item.deliveredAt, locale)}
          </Text>
        </View>

        <View style={styles.statusBadge}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>{t("earnings_delivered")}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <GradientScreen>
      <CommonHeader
        title={t("earnings_title")}
        onBackPress={() => router.back()}
      />

      <FlatList
        data={filteredEarnings}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 2 }} />}
        ListHeaderComponent={
          <View>
            {/* EARNINGS SUMMARY */}

            <View style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <View style={styles.summaryIcon}>
                  <Ionicons name="wallet-outline" size={19} color="#15803D" />
                </View>

                <Text style={styles.summaryLabel}>
                  {t("earnings_total_delivery_earnings")}
                </Text>
              </View>

              <Text style={styles.summaryAmount}>
                {formatCurrency(totalEarnings, locale)}
              </Text>

              <Text style={styles.summaryOrders}>
                {filteredEarnings.length === 1
                  ? t("earnings_one_order_delivered")
                  : t("earnings_many_orders_delivered", {
                      count: filteredEarnings.length,
                    })}
              </Text>
            </View>

            {/* FILTER */}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {t("earnings_order_history")}
              </Text>

              <Pressable
                style={styles.filterButton}
                onPress={() => setDropdownVisible(true)}
              >
                <Ionicons name="calendar-outline" size={16} color="#334155" />

                <Text style={styles.filterText}>
                  {selectedFilter === "custom"
                    ? formatDate(customDate, locale)
                    : selectedLabel}
                </Text>

                <Ionicons name="chevron-down" size={15} color="#334155" />
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons name="receipt-outline" size={27} color="#94A3B8" />
            </View>

            <Text style={styles.emptyTitle}>
              {t("earnings_empty_title")}
            </Text>

            <Text style={styles.emptySubtitle}>
              {t("earnings_empty_description")}
            </Text>
          </View>
        }
      />

      {/* FILTER DROPDOWN MODAL */}

      <Modal
        visible={dropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setDropdownVisible(false)}
        >
          <Pressable style={styles.dropdown} onPress={() => {}}>
            <Text style={styles.dropdownTitle}>
              {t("earnings_filter_title")}
            </Text>

            {FILTERS.map((filter) => {
              const isSelected = selectedFilter === filter.value;

              return (
                <Pressable
                  key={filter.value}
                  style={styles.filterOption}
                  onPress={() => handleFilterSelect(filter.value)}
                >
                  <Text
                    style={[
                      styles.filterOptionText,
                      isSelected && styles.filterOptionSelected,
                    ]}
                  >
                    {t(filter.labelKey)}
                  </Text>

                  {isSelected && (
                    <Ionicons name="checkmark" size={19} color="#15803D" />
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* CUSTOM DATE PICKER */}

      {datePickerVisible && (
        <DateTimePicker
          value={customDate}
          mode="date"
          maximumDate={new Date()}
          onChange={(event, date) => {
            setDatePickerVisible(false);

            if (event.type === "set" && date) {
              setCustomDate(date);
              setSelectedFilter("custom");
            }
          }}
        />
      )}
    </GradientScreen>
  );
};

export default EarningsScreen;

/* -------------------------------------------------
   STYLES
------------------------------------------------- */

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },

  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 26,
    borderWidth: 1,
    borderColor: "#E8EFE9",
  },

  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  summaryIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#ECFDF3",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryLabel: {
    color: "#64748B",
    fontSize: fs(13),
    fontFamily: fontStyle.medium,
  },

  summaryAmount: {
    color: Colors.textDark,
    fontSize: fs(34),
    marginTop: 13,
    fontFamily: fontStyle.bold,
  },

  summaryOrders: {
    color: "#94A3B8",
    fontSize: fs(12),
    marginTop: 5,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
    gap: 8,
  },

  sectionTitle: {
    flex: 1,
    fontSize: fs(17),
    color: Colors.textDark,
    fontFamily: fontStyle.semiBold,
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
  },

  filterText: {
    fontSize: fs(12),
    color: "#334155",
    fontFamily: fontStyle.medium,
  },

  orderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#EEF0F2",
  },

  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },

  orderDetails: {
    flex: 1,
  },

  orderId: {
    color: "#64748B",
    fontSize: fs(12),
    fontFamily: fontStyle.medium,
    marginBottom: 5,
  },

  customerName: {
    color: Colors.textDark,
    fontSize: fs(15),
    fontFamily: fontStyle.semiBold,
  },

  feeContainer: {
    alignItems: "flex-end",
  },

  feeLabel: {
    color: "#94A3B8",
    fontSize: fs(10),
    marginBottom: 4,
  },

  feeAmount: {
    color: "#15803D",
    fontSize: fs(19),
    fontFamily: fontStyle.bold,
  },

  cardDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginVertical: 13,
  },

  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 9,
  },

  dateTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
    flex: 1,
  },

  dateText: {
    color: "#64748B",
    fontSize: fs(11),
  },

  timeDivider: {
    height: 12,
    width: 1,
    backgroundColor: "#CBD5E1",
    marginHorizontal: 2,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#ECFDF3",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#16A34A",
  },

  statusText: {
    color: "#15803D",
    fontSize: fs(10),
    fontFamily: fontStyle.semiBold,
  },

  emptyContainer: {
    alignItems: "center",
    paddingTop: 45,
    paddingHorizontal: 20,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  emptyTitle: {
    color: Colors.textDark,
    fontSize: fs(15),
    fontFamily: fontStyle.semiBold,
  },

  emptySubtitle: {
    color: "#94A3B8",
    fontSize: fs(12),
    marginTop: 6,
    textAlign: "center",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  dropdown: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 17,
    paddingVertical: 12,
  },

  dropdownTitle: {
    fontSize: fs(16),
    color: Colors.textDark,
    fontFamily: fontStyle.semiBold,
    paddingVertical: 12,
    marginBottom: 4,
  },

  filterOption: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  filterOptionText: {
    fontSize: fs(14),
    color: "#475569",
  },

  filterOptionSelected: {
    color: "#15803D",
    fontFamily: fontStyle.semiBold,
  },
});
