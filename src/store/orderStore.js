import { create } from "zustand";
import { startOrderAlert, stopOrderAlert } from "../service/orderSound";
import { agentApi } from "../api/agentApi";
import { formatOrder } from "../utils/formatNewOrder";
import { Vibration } from "react-native";
import { getDeliverySocket } from "../service/socket";

const STATUS_META = {
  pending: { label: "New Order", color: "#FF9800" },
  on_way: { label: "On the Way", color: "#2196F3" },
  picked_up: { label: "Picked Up", color: "#9C27B0" },
  delivered: { label: "Delivered", color: "#4CAF50" },
};

export const useDeliveryStore = create((set, get) => ({
  /* ================= STATE ================= */

  pendingOrders: [],
  activeOrders: [],
  feedbackLoading: false,
  feedbackError: null,
  loading: false,
  error: null,
  sheetOpen: false,
  isIncomingOrder: false,

  /* ================= SOCKET ================= */

  upsertPendingOrder: (order) =>
    set((state) => {
      const formatted = order.orderId ? order : formatOrder(order);
      const alreadyActive = state.activeOrders.find(
        (o) => o.dispatchId === formatted.dispatchId,
      );

      if (alreadyActive) return state;
      const exists = state.pendingOrders.find(
        (o) => o.dispatchId === formatted.dispatchId,
      );

      if (!exists) {
        startOrderAlert();
        Vibration.vibrate(300);
        return {
          pendingOrders: [formatted, ...state.pendingOrders],
          isIncomingOrder: true,
        };
      }

      return {
        pendingOrders: state.pendingOrders.map((o) =>
          o.dispatchId === formatted.dispatchId ? formatted : o,
        ),
      };
    }),

  /* ================= REMOVE ================= */

  removePendingOrder: (dispatchId) =>
    set((state) => {
      const updated = state.pendingOrders.filter(
        (o) => o.dispatchId !== dispatchId,
      );

      console.log("Before:", state.pendingOrders.length);
      console.log("After:", updated.length);

      return {
        pendingOrders: updated,
      };
    }),

  /* ================= ORDER DECISION ================= */

  acceptOrder: async (payload) => {
    const { dispatchId, ...apiPayload } = payload;

    const res = await get().handleRequest(() =>
      agentApi.orderDecision({
        order_id: apiPayload.order_id,
        branch_id: apiPayload.branch_id,
        action: apiPayload.action,
        latitude: apiPayload.latitude,
        longitude: apiPayload.longitude,
      }),
    );

    if (res?.success) {
      console.log("📦 Rider joined room:", dispatchId);
    }

    const order = get().pendingOrders.find((o) => o.dispatchId === dispatchId);

    get().removePendingOrder(dispatchId);

    if (order) {
      set((state) => ({
        activeOrders: [order, ...state.activeOrders],
      }));
    }

    await stopOrderAlert();
    await get().fetchActiveOrders();
    get().clearIncomingOrder();

    return res;
  },

  rejectOrder: async (payload) => {
    const { dispatchId, ...apiPayload } = payload;

    const res = await get().handleRequest(() =>
      agentApi.orderDecision(apiPayload),
    );

    get().removePendingOrder(dispatchId);

    await stopOrderAlert();
    await get().fetchActiveOrders();
    get().clearIncomingOrder();

    return res;
  },

  /* ================= ACTIVE ORDERS ================= */

  fetchActiveOrders: async () => {
    const res = await agentApi.getActiveOrders();
    const data = res?.data || [];
    const formatted = data.map(formatOrder);
    set({ activeOrders: formatted });
    return formatted;
  },

  /* ================= ACTIONS ================= */

  pickupOrder: async (payload) => {
    const res = await get().handleRequest(() => agentApi.pickupOrder(payload));

    await get().fetchActiveOrders();
    return res;
  },

  completeOrder: async (payload) => {
    const res = await agentApi.completeOrder(payload);
    // console.log(res);
    set((state) => ({
      activeOrders: state.activeOrders.filter(
        (o) => o.orderId !== payload.orderId,
      ),
    }));
    await get().fetchActiveOrders();
    return res;
  },

  /* ================= UI ================= */

  openSheet: () => set({ sheetOpen: true }),
  closeSheet: () => set({ sheetOpen: false }),

  setIncomingOrder: () => set({ isIncomingOrder: true }),
  clearIncomingOrder: () => set({ isIncomingOrder: false }),

  /* ================= API HANDLER ================= */

  handleRequest: async (apiCall) => {
    try {
      set({ loading: true, error: null });

      const res = await apiCall();

      set({ loading: false });
      return res;
    } catch (error) {
      set({
        loading: false,
        error: error?.response?.data?.message || "Something went wrong",
      });

      throw error;
    }
  },

  submitFeedback: async (payload) => {
    try {
      set({ feedbackLoading: true, feedbackError: null });

      const res = await agentApi.addOrderFeedback(payload);

      set({ feedbackLoading: false });

      return res;
    } catch (error) {
      set({
        feedbackLoading: false,
        feedbackError:
          error?.response?.data?.message || "Failed to submit feedback",
      });

      throw error;
    }
  },
  updateOrderStatus: (orderId, status) =>
    set((state) => ({
      activeOrders: state.activeOrders.map((order) =>
        Number(order.orderId) === Number(orderId)
          ? {
              ...order,
              status,
              statusMeta: STATUS_META[status] ?? order.statusMeta,
            }
          : order,
      ),
    })),
  removeOrder: (orderId) =>
    set((state) => ({
      activeOrders: state.activeOrders.filter(
        (order) => Number(order.orderId) !== Number(orderId),
      ),
      pendingOrders: state.pendingOrders.filter(
        (order) => Number(order.orderId) !== Number(orderId),
      ),
    })),
}));
