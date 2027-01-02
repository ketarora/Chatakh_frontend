import { useEffect, useState } from "react";
import api, { setupAxiosInterceptors, makeAuthenticatedRequest } from "../api/axios";
import * as Clerk from "@clerk/clerk-react";

const VITE_API_URL = import.meta.env.VITE_API_URL || window.location.origin;

const SIZES = ["S", "M", "L", "XL"];

const useSafeAdminAuth = () => {
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const auth = Clerk.useAuth();
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const userState = Clerk.useUser();
    return { ...auth, ...userState, clerkLive: true };
  } catch {
    return { getToken: async () => null, user: null, isLoaded: true, isSignedIn: false, clerkLive: false };
  }
};

const AdminDashboard = () => {
  const { getToken, user, isLoaded, isSignedIn, clerkLive } = useSafeAdminAuth();
  const [images, setImages] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [interceptorReady, setInterceptorReady] = useState(false);

  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [editing, setEditing] = useState(null);

  const [coupons, setCoupons] = useState([]);
  const [couponMode, setCouponMode] = useState("shared");
  const [couponCount, setCouponCount] = useState(5);
  const [couponDiscount, setCouponDiscount] = useState(10);
  const [couponLabel, setCouponLabel] = useState("");
  const [newCodes, setNewCodes] = useState([]);
  const [couponBusy, setCouponBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    stock: "",
    izes: [...SIZES],
    shippingCharge: "",
    mainCollection: "",
    category: "",
    subcategory: "",
    isNavratri: false,
  });

  const mainCollectionOptions = [
    { value: "threads-of-aura", label: "The Threads of Aura" },
    { value: "colors-of-aura", label: "The Colors of Aura" },
    { value: "accessories", label: "Accessories" },
    { value: "bandhani", label: "Bandhej - The Sheer Edit" },
  ];

  // Define subcategories for each category
  const subcategoryMap = {
    men: [
      { value: "shirts", label: "Shirts" },
      { value: "pants", label: "Pants" },
      { value: "tshirts", label: "T-Shirts" },
      { value: "shorts", label: "Shorts" },
      { value: "accessories", label: "Accessories" },
    ],
    women: [
      { value: "tops", label: "Tops" },
      { value: "dresses", label: "Dresses" },
      { value: "skirts", label: "Skirts" },
      { value: "leggings", label: "Leggings" },
      { value: "accessories", label: "Accessories" },
    ],
    couple: [
      { value: "matching-sets", label: "Matching Sets" },
      { value: "couple-tees", label: "Couple T-Shirts" },
      { value: "couple-outfits", label: "Couple Outfits" },
      { value: "accessories", label: "Accessories" },
    ],
    unisex: [
      { value: "tshirts", label: "T-Shirts" },
      { value: "shirts", label: "Shirts" },
      { value: "hoodies", label: "Hoodies" },
      { value: "accessories", label: "Accessories" },
    ],
  };

  // Setup interceptor when getToken is available
  useEffect(() => {
    if (getToken) {
      setupAxiosInterceptors(getToken);
      setInterceptorReady(true);
      console.log("✅ AdminDashboard: Interceptor setup complete");
    }
  }, [getToken]);

  const fetchAdminData = async () => {
    try {
      console.log("🔄 Fetching admin data...");
      
      // Use the interceptor if ready, otherwise use makeAuthenticatedRequest
      let productsRes, ordersRes, couponsRes;
      
      if (interceptorReady) {
        // Interceptor ready - use normal api calls
        [productsRes, ordersRes, couponsRes] = await Promise.all([
          api.get("/api/products"),
          api.get("/api/orders"),
          api.get("/api/coupons"),
        ]);
      } else {
        // Interceptor not ready yet - use authenticated request manually
        console.warn("⚠️ Interceptor not ready, using direct token injection");
        [productsRes, ordersRes, couponsRes] = await Promise.all([
          makeAuthenticatedRequest("get", "/api/products", null, getToken),
          makeAuthenticatedRequest("get", "/api/orders", null, getToken),
          makeAuthenticatedRequest("get", "/api/coupons", null, getToken),
        ]);
      }

      setProducts(productsRes.data);
      setOrders(ordersRes.data);
      setCoupons(couponsRes.data || []);
      setLoadError(null);
      console.log("✅ Admin data loaded successfully");
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message;
      setLoadError(errorMsg);
      console.error("❌ DATA FETCH ERROR:", {
        status: err.response?.status,
        message: errorMsg,
        endpoint: err.response?.config?.url,
        full: err,
      });
    }
  };

  // Fetch data when user is authenticated, signed in, is admin, AND interceptor is ready
  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      console.log("⏳ Waiting for Clerk authentication...");
      return;
    }
    
    if (user?.publicMetadata?.role !== "admin") {
      console.log("⚠️ User is not an admin");
      return;
    }

    if (!interceptorReady) {
      console.log("⏳ Waiting for interceptor to be ready...");
      return;
    }

    console.log("✅ All conditions met, fetching admin data");
    fetchAdminData();
  }, [isLoaded, isSignedIn, user, interceptorReady]);

  if (!clerkLive) {
    return (
      <div style={{ minHeight: "70vh", display: "grid", placeItems: "center", background: "#FFF9F2", padding: 24, textAlign: "center" }}>
        <div>
          <h2 style={{ fontFamily: "Fraunces, serif" }}>Admin needs sign-in</h2>
          <p style={{ color: "#8A6B6F" }}>Clerk is unavailable in this preview. Add your Clerk key to open the dashboard.</p>
        </div>
      </div>
    );
  }

  if (!isLoaded) return <p>Loading...</p>;

  if (!isSignedIn) return <h2>Please login</h2>;

  if (user.publicMetadata?.role !== "admin") {
    return <h2>Access denied</h2>;
  }

  /* ---------------- IMAGE UPLOAD ---------------- */
  const uploadImages = async (files) => {
    try {
      console.log("📸 Starting image upload...", {
        fileCount: files.length,
        currentImages: images.length
      });

      if (files.length === 0) {
        console.warn("⚠️ No files selected");
        return;
      }

      if (images.length + files.length > 8) {
        alert(`Maximum 8 images allowed. You have ${images.length} images already.`);
        return;
      }

      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append("images", files[i]);
      }

      console.log("📤 Uploading to /api/products/upload...");
      const res = await api.post("/api/products/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      console.log("✅ Upload response received:", res.data);

      if (!res.data || !res.data.imageUrls) {
        console.error("❌ Invalid response format:", res.data);
        alert("Upload failed: Invalid response from server");
        return;
      }

      setImages(prev => [...prev, ...res.data.imageUrls]);
      console.log("✅ Images added to state:", res.data.imageUrls);
      alert(`✅ ${files.length} image(s) uploaded successfully!`);
    } catch (error) {
      const errorMsg = error.response?.data?.message || error.message || "Image upload failed";
      console.error("❌ UPLOAD ERROR DETAILS:", {
        status: error.response?.status,
        message: errorMsg,
        responseData: error.response?.data,
        fullError: error
      });
      alert(`Upload failed: ${errorMsg}`);
    }
  };

  /* ---------------- CREATE PRODUCT ---------------- */
  const submit = async () => {
    if (!form.name || !form.description || form.price === "") {
      alert("All fields are required");
      return;
    }

    if (!form.mainCollection || !form.category) {
      alert("Please select main collection and category");
      return;
    }

    if (!Array.isArray(form.sizes) || form.sizes.length === 0) {
      alert("Please tick at least one size that is in stock");
      return;
    }

    if (images.length === 0) {
      alert("Please upload at least one image");
      return;
    }

    try {
      const { data } = await api.post(
        "/api/products",
        {
          ...form,
          price: Number(form.price),
          stock: Number(form.stock),
          shippingCharge: Number(form.shippingCharge) || 0,
          sizes: form.sizes,
          images: images,
        }
      );

      alert("Product created successfully!");
      await fetchAdminData();
      setForm({
        name: "",
        description: "",
        price: "",
        stock: "",
        izes: [...SIZES],
        shippingCharge: "",
        mainCollection: "",
        category: "",
        subcategory: "",
        isNavratri: false,
      });
      setImages([]);
    } catch (err) {
      console.error("CREATE PRODUCT ERROR:", err.response?.data || err.message);
      alert(err.response?.data?.message || "Product creation failed");
    }
  };

  /* ---------------- EDIT PRODUCT ---------------- */
  const startEdit = (p) => {
    setEditing(p._id);
    setForm({
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      sizes: p.sizes?.length ? p.sizes : [...SIZES],
      shippingCharge: p.shippingCharge || "",
      mainCollection: p.mainCollection || "",
      category: p.category,
      subcategory: p.subcategory || "",
      isNavratri: Boolean(p.isNavratri),
    });
    setImages(p.images || []);
  };

  const update = async () => {
    if (images.length === 0) {
      alert("Please ensure at least one image is present");
      return;
    }

    if (!Array.isArray(form.sizes) || form.sizes.length === 0) {
      alert("Please tick at least one size that is in stock");
      return;
    }

    try {
      await api.put(
        `/api/products/${editing}`,
        {
          ...form,
          price: Number(form.price),
          stock: Number(form.stock),
          sizes: form.sizes,
          shippingCharge: Number(form.shippingCharge) || 0,
          images: images,
        }
      );

      alert("Product updated successfully!");
      setEditing(null);
      setForm({
        name: "",
        description: "",
        price: "",
        stock: "",
        izes: [...SIZES],
        shippingCharge: "",
        mainCollection: "",
        category: "",
        subcategory: "",
        isNavratri: false,
      });
      setImages([]);
      await fetchAdminData();
    } catch (err) {
      console.error("UPDATE ERROR:", err);
      alert(err.response?.data?.message || "Product update failed");
    }
  };

  /* ---------------- DELETE PRODUCT ---------------- */
  const remove = async (id) => {
    if (!window.confirm("Delete this product?")) return;

    try {
      await api.delete(`/api/products/${id}`);
      alert("Product deleted successfully!");
      await fetchAdminData();
    } catch (err) {
      console.error("DELETE ERROR:", err);
      alert(err.response?.data?.message || "Product deletion failed");
    }
  };

  /* ---------------- UPDATE ORDER STATUS ---------------- */
  const updateStatus = async (orderId, status) => {
    try {
      await api.put(
        `/api/orders/${orderId}/status`,
        { status }
      );
      alert("Order status updated successfully!");
      await fetchAdminData();
    } catch (err) {
      console.error("UPDATE STATUS ERROR:", err);
      alert(err.response?.data?.message || "Order status update failed");
    }
  };

  /* ---------------- DELETE ORDER ---------------- */
  const deleteOrder = async (orderId) => {
    if (!window.confirm("Delete this order? This action cannot be undone.")) return;
    try {
      await api.delete(`/api/orders/${orderId}`);
      alert("Order deleted successfully!");
      await fetchAdminData();
    } catch (err) {
      console.error("DELETE ORDER ERROR:", err);
      alert(err.response?.data?.message || "Order deletion failed");
    }
  };

  /* ---------------- COUPONS ---------------- */
  const generateCoupons = async () => {
    try {
      setCouponBusy(true);
      const { data } = await api.post("/api/coupons", {
        mode: couponMode,
        count: couponMode === "shared" ? 1 : Number(couponCount) || 1,
        discountPercent: Number(couponDiscount) || 10,
        label: couponLabel.trim(),
      });
      setNewCodes(data.map((c) => ({ code: c.code, discountPercent: c.discountPercent })));
      setCouponLabel("");
      await fetchAdminData();
    } catch (err) {
      alert("Could not create codes: " + (err.response?.data?.message || err.message));
    } finally {
      setCouponBusy(false);
    }
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      setTimeout(() => setCopiedCode(""), 1800);
    } catch {
      window.prompt("Copy this code:", text);
    }
  };

  const couponStatus = (c) => {
    if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) {
      return { text: "Expired", cls: "bg-gray-100 text-gray-500 border-gray-200" };
    }
    if (c.mode === "shared") {
      const n = (c.uses || []).length;
      return n > 0
        ? { text: `Used by ${n}`, cls: "bg-amber-50 text-amber-700 border-amber-200" }
        : { text: "Unused", cls: "bg-green-50 text-green-700 border-green-200" };
    }
    if (c.usedBy) {
      return { text: "Used", cls: "bg-red-50 text-red-600 border-red-200" };
    }
    return {
      text: c.source === "welcome" ? "Personal · Unused" : "Unused",
      cls: "bg-green-50 text-green-700 border-green-200",
    };
  };

  const deleteCoupon = async (id) => {
    if (!window.confirm("Delete this code?")) return;
    try {
      await api.delete(`/api/coupons/${id}`);
      await fetchAdminData();
    } catch (err) {
      alert("Could not delete code: " + (err.response?.data?.message || err.message));
    }
  };

  /* ---------------- APPROVE RETURN ---------------- */
  const approveReturn = async (orderId) => {
    try {
      await api.put(
        `/api/orders/${orderId}/approve-return`,
        { refundStatus: "Processed" }
      );

      alert("Return request approved successfully");
      await fetchAdminData();
    } catch (err) {
      alert("Error approving return: " + (err.response?.data?.message || err.message));
    }
  };

  /* ---------------- REJECT RETURN ---------------- */
  const rejectReturn = async (orderId) => {
    try {
      await api.put(
        `/api/orders/${orderId}/reject-return`,
        {}
      );

      alert("Return request rejected successfully");
      await fetchAdminData();
    } catch (err) {
      alert("Error rejecting return: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-gray-100 py-12 px-4 md:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-12">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent mb-2">
            Admin Dashboard
          </h1>
          <p className="text-gray-600">Manage products and orders</p>
        </div>

        {loadError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-8">
            <p className="text-red-700 font-semibold">Data Load Error: {loadError}</p>
          </div>
        )}

        {/* ADD PRODUCT */}
        <section className="bg-white rounded-2xl shadow-lg p-8 mb-12">
          <h3 className="text-2xl font-bold text-slate-900 mb-6">Add New Product</h3>

          <div className="grid md:grid-cols-2 gap-4 mb-6">
            <input
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
              placeholder="Product Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
              placeholder="Price"
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <div className="border-2 border-gray-200 rounded-xl px-4 py-3 md:col-span-2">
              <p className="text-sm font-semibold text-slate-900 mb-2">Available sizes — tick only the sizes you have in stock (one piece = one size)</p>
              <div className="flex flex-wrap gap-4 mb-3">
                {SIZES.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={(form.sizes || []).includes(s)}
                      onChange={(e) => setForm({
                        ...form,
                        sizes: e.target.checked ? [...(form.sizes || []), s] : (form.sizes || []).filter((x) => x !== s),
                      })}
                    />
                    {s}
                  </label>
                ))}
              </div>
              <input
                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                placeholder="Stock Quantity (total pieces)"
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>
            <input
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
              placeholder="Shipping Charge (₹)"
              type="number"
              value={form.shippingCharge}
              onChange={(e) => setForm({ ...form, shippingCharge: e.target.value })}
            />
            <select
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
              value={form.mainCollection}
              onChange={(e) => setForm({ ...form, mainCollection: e.target.value })}
            >
              <option value="">Select Main Collection</option>
              {mainCollectionOptions.map((collection) => (
                <option key={collection.value} value={collection.value}>
                  {collection.label}
                </option>
              ))}
            </select>
            <select
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value, subcategory: "" })}
            >
              <option value="">Select Category</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="couple">Couple</option>
              <option value="unisex">Unisex</option>
            </select>
            {form.category && (
              <select
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                value={form.subcategory}
                onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
              >
                <option value="">Select Sub-Category</option>
                {subcategoryMap[form.category]?.map((sub) => (
                  <option key={sub.value} value={sub.value}>
                    {sub.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <textarea
            className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 w-full mb-6 text-slate-900 font-medium"
            placeholder="Product Description"
            rows="4"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-900 mb-3">Product Images (Max 8)</label>
            <input
              type="file"
              multiple
              accept="image/*"
              className="block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-gradient-to-r file:from-slate-900 file:to-slate-800 file:text-white file:font-semibold file:cursor-pointer hover:file:from-slate-800 hover:file:to-slate-700 transition-all duration-300"
              onChange={(e) => uploadImages(Array.from(e.target.files || []))}
            />
            <p className="text-xs text-gray-500 mt-2">You can upload up to {8 - images.length} more image(s)</p>
            
            {images.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-slate-900 mb-3">Uploaded Images ({images.length})</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {images.map((img, idx) => (
                    <div key={idx} className="relative group">
                      <div className="w-full aspect-square rounded-xl overflow-hidden shadow-md">
                        <img 
                          src={img.startsWith('http') ? img : `${VITE_API_URL}${img}`}
                          alt={`Preview ${idx + 1}`} 
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setImages(images.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-sm font-bold"
                      >
                        ×
                      </button>
                      <p className="text-xs text-gray-500 text-center mt-1">Image {idx + 1}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={submit}
            className="w-full md:w-auto bg-[#00aeb2] hover:from-blue-600 hover:to-blue-700 text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-blue-400/50 hover:shadow-xl transition-all duration-300 transform hover:scale-105"
          >
            Add Product
          </button>
        </section>

        {/* EDIT PRODUCT */}
        {editing && (
          <section className="bg-white rounded-2xl shadow-lg p-8 mb-12 border-2 border-blue-400">
            <h3 className="text-2xl font-bold text-slate-900 mb-6">Edit Product</h3>

            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <input
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                placeholder="Product Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <input
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                placeholder="Price"
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
              <div className="border-2 border-gray-200 rounded-xl px-4 py-3 md:col-span-2">
                <p className="text-sm font-semibold text-slate-900 mb-2">Available sizes — tick only the sizes you have in stock (one piece = one size)</p>
                <div className="flex flex-wrap gap-4 mb-3">
                  {SIZES.map((s) => (
                    <label key={s} className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={(form.sizes || []).includes(s)}
                        onChange={(e) => setForm({
                          ...form,
                          sizes: e.target.checked ? [...(form.sizes || []), s] : (form.sizes || []).filter((x) => x !== s),
                        })}
                      />
                      {s}
                    </label>
                  ))}
                </div>
                <input
                  className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                  placeholder="Stock Quantity (total pieces)"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
              <input
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                placeholder="Shipping Charge (₹)"
                type="number"
                value={form.shippingCharge}
                onChange={(e) => setForm({ ...form, shippingCharge: e.target.value })}
              />
              <select
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                value={form.mainCollection}
                onChange={(e) => setForm({ ...form, mainCollection: e.target.value })}
              >
                <option value="">Select Main Collection</option>
                {mainCollectionOptions.map((collection) => (
                  <option key={collection.value} value={collection.value}>
                    {collection.label}
                  </option>
                ))}
              </select>
              <select
                className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value, subcategory: "" })}
              >
                <option value="">Select Category</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="couple">Couple</option>
              <option value="unisex">Unisex</option>
              </select>
              {form.category && (
                <select
                  className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 text-slate-900 font-medium"
                  value={form.subcategory}
                  onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                >
                  <option value="">Select Sub-Category</option>
                  {subcategoryMap[form.category]?.map((sub) => (
                    <option key={sub.value} value={sub.value}>
                      {sub.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <textarea
              className="border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-slate-900 transition-colors duration-300 w-full mb-6 text-slate-900 font-medium"
              placeholder="Product Description"
              rows="4"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />

            <div className="mb-6">
              <label className="block text-sm font-semibold text-slate-900 mb-3">Product Images (Max 8)</label>
              <input
                type="file"
                multiple
                accept="image/*"
                className="block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-gradient-to-r file:from-slate-900 file:to-slate-800 file:text-white file:font-semibold file:cursor-pointer hover:file:from-slate-800 hover:file:to-slate-700 transition-all duration-300"
                onChange={(e) => uploadImages(Array.from(e.target.files || []))}
              />
              <p className="text-xs text-gray-500 mt-2">You can upload up to {8 - images.length} more image(s)</p>
              
              {images.length > 0 && (
                <div className="mt-4">
                  <p className="text-sm font-semibold text-slate-900 mb-3">Product Images ({images.length})</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <div className="w-full aspect-square rounded-xl overflow-hidden shadow-md">
                          <img 
                            src={img.startsWith('http') ? img : `${VITE_API_URL}${img}`}
                            alt={`Preview ${idx + 1}`} 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setImages(images.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-sm font-bold"
                        >
                          ×
                        </button>
                        <p className="text-xs text-gray-500 text-center mt-1">Image {idx + 1}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={update}
                className="flex-1 md:flex-none bg-[#00aeb2] hover:from-[#00aeb2] hover:to-[#018486] text-white px-8 py-4 rounded-xl font-semibold hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                Save Changes
              </button>
              <button
                onClick={() => {
                  setEditing(null);
                  setForm({
                    name: "",
                    description: "",
                    price: "",
                    stock: "",
                    izes: [...SIZES],
                    shippingCharge: "",
                    mainCollection: "",
                    category: "",
                    subcategory: "",
                    isNavratri: false,
                  });
                  setImages([]);
                }}
                className="flex-1 md:flex-none bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 text-white px-8 py-4 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        {/* PRODUCTS */}
        <section className="bg-white rounded-2xl shadow-lg p-8 mb-12">
          <h3 className="text-2xl font-bold text-slate-900 mb-6">Products ({products.length})</h3>

          <div className="space-y-4">
            {products.length > 0 ? (
              products.map((p) => (
                <div
                  key={p._id}
                  className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gray-50 rounded-2xl p-5 hover:shadow-md transition-all duration-300"
                >
                  <div className="flex items-center gap-4 w-full md:flex-1">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-200 flex-shrink-0 flex-none">
                      <img
                        src={
                          p.images && p.images.length > 0
                            ? p.images[0].startsWith('http') ? p.images[0] : `${VITE_API_URL}${p.images[0]}`
                            : "/img1.jpeg"
                        }
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1">
                      <p className="font-semibold text-slate-900 text-lg">
                        {p.name}
                      </p>
                      <p className="text-sm text-gray-600 line-clamp-1">{p.description}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-lg font-bold text-blue-400">₹{p.price}</p>
                        <span className={`text-xs px-2 py-1 rounded-md font-semibold border ${p.stock == null ? "bg-gray-50 text-gray-600 border-gray-200" : Number(p.stock) > 0 ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-600 border-red-200"}`}>
                          {p.stock == null ? "Stock: —" : Number(p.stock) > 0 ? `Stock: ${p.stock}` : "Out of stock"}
                        </span>
                        <span className="text-xs px-2 py-1 rounded-md font-semibold border bg-gray-50 text-gray-600 border-gray-200">
                          Sizes: {p.sizes?.length ? p.sizes.join(", ") : "All"}
                        </span>
                        {p.shippingCharge > 0 && (
                          <span className="bg-blue-50 text-blue-600 text-xs px-2 py-1 rounded-md font-semibold border border-blue-200">
                            + ₹{p.shippingCharge} Shipping
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3 w-full md:w-auto">
                    <button
                      onClick={() => startEdit(p)}
                      className="flex-1 md:flex-none px-6 py-2 border-2 border-blue-400 text-blue-400 rounded-xl font-semibold hover:bg-blue-400/20 transition-all duration-300"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => remove(p._id)}
                      className="flex-1 md:flex-none px-6 py-2 border-2 border-red-400 text-red-400 rounded-xl font-semibold hover:bg-red-400/20 transition-all duration-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No products yet</p>
              </div>
            )}
          </div>
        </section>

        {/* COUPONS */}
        <section className="bg-white rounded-2xl shadow-lg p-8 mb-12">
          <h3 className="text-2xl font-bold text-slate-900 mb-2">Coupon Codes</h3>
          <p className="text-sm text-gray-600 mb-6">Shared code: one code for friends and family, each account can use it once. One-time code: works for one order only.</p>

          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <button
              type="button"
              onClick={() => setCouponMode("shared")}
              className={`px-5 py-3 rounded-xl font-semibold border-2 ${couponMode === "shared" ? "border-[#00aeb2] bg-[#e6fafa] text-[#007d80]" : "border-gray-200 text-gray-600"}`}
            >
              Shared · one use per account
            </button>
            <button
              type="button"
              onClick={() => setCouponMode("single")}
              className={`px-5 py-3 rounded-xl font-semibold border-2 ${couponMode === "single" ? "border-[#00aeb2] bg-[#e6fafa] text-[#007d80]" : "border-gray-200 text-gray-600"}`}
            >
              One-time · one order only
            </button>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-6">
            <div className="flex items-center gap-2">
              {[5, 10, 15, 20].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCouponDiscount(p)}
                  className={`px-3 py-2 rounded-xl font-bold border-2 ${Number(couponDiscount) === p ? "border-[#00aeb2] bg-[#e6fafa] text-[#007d80]" : "border-gray-200 text-gray-600"}`}
                >
                  {p}%
                </button>
              ))}
              <input
                type="number"
                min="1"
                max="90"
                value={couponDiscount}
                onChange={(e) => setCouponDiscount(e.target.value)}
                className="border-2 border-gray-200 rounded-xl px-3 py-3 text-slate-900 font-medium w-20"
                aria-label="Discount percent"
              />
            </div>
            <input
              type="text"
              placeholder="Note — kiske liye? e.g. Friends &amp; family"
              value={couponLabel}
              onChange={(e) => setCouponLabel(e.target.value)}
              maxLength={80}
              className="border-2 border-gray-200 rounded-xl px-4 py-3 text-slate-900 font-medium flex-1 min-w-[200px]"
              aria-label="Note for this code"
            />
            {couponMode === "single" && (
              <input
                type="number"
                min="1"
                max="50"
                value={couponCount}
                onChange={(e) => setCouponCount(e.target.value)}
                className="border-2 border-gray-200 rounded-xl px-4 py-3 text-slate-900 font-medium w-full sm:w-28"
                aria-label="How many codes"
              />
            )}
            <button
              onClick={generateCoupons}
              disabled={couponBusy}
              className="bg-[#00aeb2] text-white px-8 py-3 rounded-xl font-semibold disabled:opacity-60"
            >
              {couponBusy ? "Creating…" : couponMode === "shared" ? "Create Shared Code" : "Create Codes"}
            </button>
          </div>

          {newCodes.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6">
              <p className="text-sm font-semibold text-green-800 mb-2">New code — tap to copy and send:</p>
              <div className="flex flex-wrap gap-2">
                {newCodes.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => copyText(c.code)}
                    className="font-mono text-sm font-semibold text-slate-900 bg-white border border-green-300 rounded-lg px-3 py-2"
                  >
                    {c.code} · {c.discountPercent}% {copiedCode === c.code ? "✓ copied" : "· copy"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {coupons.length === 0 ? (
            <p className="text-gray-500">No codes yet.</p>
          ) : (
            <div className="space-y-2">
              {coupons.map((c) => {
                const st = couponStatus(c);
                return (
                  <div key={c._id} className="flex items-center justify-between gap-3 bg-gray-50 rounded-xl px-4 py-3 flex-wrap">
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-slate-900">{c.code}</p>
                      <p className="text-xs text-gray-500">
                        {c.discountPercent}% off
                        {c.mode === "shared"
                          ? " · Shared (one use per account)"
                          : c.source === "welcome"
                            ? " · Personal next-order code"
                            : " · One-time code"}
                        {c.label ? ` · ${c.label}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded-md font-semibold border ${st.cls}`}>
                        {st.text}
                      </span>
                      <button
                        onClick={() => copyText(c.code)}
                        className="text-xs px-3 py-1 border border-gray-300 text-slate-700 rounded-lg font-semibold"
                      >
                        {copiedCode === c.code ? "Copied" : "Copy"}
                      </button>
                      <button
                        onClick={() => deleteCoupon(c._id)}
                        className="text-xs px-3 py-1 border border-red-300 text-red-500 rounded-lg font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ORDERS */}
        <section className="bg-white rounded-2xl shadow-lg p-8">
          <h3 className="text-2xl font-bold text-slate-900 mb-6">Orders ({orders.length})</h3>

          <div className="space-y-6">
            {orders.length > 0 ? (
              orders.map((o) => (
                <div 
                  key={o._id} 
                  className={`rounded-2xl p-6 transition-all duration-300 ${
                    o.orderStatus === "Cancelled" 
                      ? "bg-red-50 border-2 border-red-300" 
                      : "bg-gray-50 border-2 border-gray-200"
                  }`}
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                    <div>
                      <p className="font-bold text-slate-900 text-lg">Order #{o._id.slice(-8)}</p>
                      <p className="text-sm text-gray-600">User: <span className="font-medium">{o.userId}</span></p>
                      <p className="text-sm text-gray-600 mt-1">{new Date(o.createdAt).toLocaleDateString('en-IN')}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      {o.returnRequest && o.returnRequest.status !== "None" && (
                        <span className={`inline-block px-4 py-2 rounded-full font-semibold text-sm ${
                          o.returnRequest.status === "Completed"
                            ? "bg-green-200 text-green-800"
                            : o.returnRequest.status === "Approved"
                            ? "bg-blue-200 text-blue-800"
                            : o.returnRequest.status === "Rejected"
                            ? "bg-red-200 text-red-800"
                            : "bg-yellow-200 text-yellow-800"
                        }`}>
                          Return: {o.returnRequest.status}
                        </span>
                      )}
                      <div className="w-full md:w-auto flex flex-col sm:flex-row gap-2">
                        {o.orderStatus === "Cancelled" ? (
                          <span className="inline-block bg-red-200 text-red-800 px-6 py-2 rounded-full font-semibold h-fit">
                            CANCELLED
                          </span>
                        ) : (
                          <select
                          className="w-full sm:w-auto border-2 border-gray-300 rounded-xl px-4 py-2 font-semibold text-slate-900 focus:outline-none focus:border-blue-500 transition-colors duration-300 h-fit"
                            value={o.orderStatus}
                            onChange={(e) => updateStatus(o._id, e.target.value)}
                          >
                            <option value="Placed">Placed</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        )}
                        <button
                          onClick={() => deleteOrder(o._id)}
                          className="px-4 py-2 bg-red-100 text-red-600 font-bold rounded-xl hover:bg-red-200 transition-colors border border-red-200 flex items-center justify-center gap-1 h-fit"
                          title="Delete Order"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-4 mb-4">
                    <p className="text-sm font-semibold text-slate-900 mb-3">Items:</p>
                    <ul className="space-y-2 mb-4 animate-fade-in">
                      {o.items.map((item, idx) => (
                        <li key={idx} className="text-sm text-gray-700 flex justify-between">
                          <span>{item.name} (Size: {item.size})</span>
                          <span className="font-semibold">₹{item.price} × {item.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    {o.shippingAddress && (
                      <div className="border-t border-gray-100 pt-3">
                        <p className="text-sm font-semibold text-slate-900 mb-2">Shipping Address:</p>
                        <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                          <p className="font-medium text-slate-900">{o.shippingAddress.fullName}</p>
                          <p>{o.shippingAddress.address}</p>
                          <p>{o.shippingAddress.city}, {o.shippingAddress.state} - {o.shippingAddress.pincode}</p>
                          <p className="mt-1">{o.shippingAddress.phone}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* RETURN REQUEST DETAILS */}
                  {o.returnRequest && o.returnRequest.status !== "None" && (
                    <div className="bg-purple-50 border-2 border-purple-300 rounded-xl p-4 mb-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="text-sm font-bold text-purple-900 mb-2">Return Request Details</p>
                          <p className="text-sm text-gray-700"><span className="font-semibold">Reason:</span> {o.returnRequest.reason}</p>
                          <p className="text-sm text-gray-700 mt-1"><span className="font-semibold">Description:</span> {o.returnRequest.description}</p>
                          <p className="text-sm text-gray-700 mt-1"><span className="font-semibold">Refund Amount:</span> ₹{o.returnRequest.refundAmount}</p>
                          {o.returnRequest.requestedAt && (
                            <p className="text-sm text-gray-600 mt-1">Requested on: {new Date(o.returnRequest.requestedAt).toLocaleDateString('en-IN')}</p>
                          )}
                        </div>
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                          o.returnRequest.status === "Completed"
                            ? "bg-green-200 text-green-800"
                            : o.returnRequest.status === "Approved"
                            ? "bg-blue-200 text-blue-800"
                            : o.returnRequest.status === "Rejected"
                            ? "bg-red-200 text-red-800"
                            : "bg-yellow-200 text-yellow-800"
                        }`}>
                          {o.returnRequest.status}
                        </span>
                      </div>

                      {/* RETURN ACTION BUTTONS */}
                      {o.returnRequest.status === "Requested" && (
                        <div className="flex gap-3 mt-4">
                          <button
                            onClick={() => approveReturn(o._id)}
                            className="flex-1 px-4 py-2 bg-green-500/20 text-green-700 font-semibold rounded-lg hover:bg-green-500/30 transition-all duration-300 border border-green-500/50"
                          >
                            Approve Return
                          </button>
                          <button
                            onClick={() => rejectReturn(o._id)}
                            className="flex-1 px-4 py-2 bg-red-500/20 text-red-700 font-semibold rounded-lg hover:bg-red-500/30 transition-all duration-300 border border-red-500/50"
                          >
                            Reject Return
                          </button>
                        </div>
                      )}

                      {o.returnRequest.refundStatus && (
                        <p className="text-sm text-gray-700 mt-3">
                          <span className="font-semibold">Refund Status:</span> <span className={`font-semibold ${
                            o.returnRequest.refundStatus === "Processed" ? "text-green-600" : "text-yellow-600"
                          }`}>{o.returnRequest.refundStatus}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="bg-white rounded-xl p-3">
                      <p className="text-xs text-gray-600">Payment Status</p>
                      <p className="font-bold text-blue-400">{o.paymentStatus || 'Paid'}</p>
                    </div>
                    <div className="bg-white rounded-xl p-3">
                      <p className="text-xs text-gray-600">Shipping</p>
                      <p className="font-semibold text-slate-900">
                        {o.shippingCost > 0 ? `₹${o.shippingCost}` : 'Free'}
                      </p>
                    </div>
                    <div className="bg-white rounded-xl p-3 col-span-2 md:col-span-1">
                      <p className="text-xs text-gray-600">Total</p>
                      <p className="font-bold text-2xl text-slate-900">₹{o.totalAmount}</p>
                    </div>
                  </div>

                  {/* PAYMENT INFORMATION */}
                  {o.paymentInfo && (
                    <div className="bg-blue-50 border-2 border-blue-300 rounded-xl p-4 mt-4">
                      <p className="text-sm font-bold text-blue-900 mb-3">Payment Information</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-white rounded-lg p-3">
                          <p className="text-xs text-gray-600">Order ID</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 break-all">{o.paymentInfo.razorpay_order_id || "N/A"}</p>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <p className="text-xs text-gray-600">Payment ID</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 break-all">{o.paymentInfo.razorpay_payment_id || "N/A"}</p>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <p className="text-xs text-gray-600">Payment Method</p>
                          <p className="font-semibold text-slate-900">{o.paymentInfo.paymentMethod || "Unknown"}</p>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <p className="text-xs text-gray-600">Amount Paid</p>
                          <p className="font-bold text-green-600">₹{o.totalAmount}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {o.orderStatus === "Cancelled" && (
                    <p className="mt-4 text-sm text-red-600 font-semibold">This order was cancelled by the user</p>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No orders yet</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminDashboard;
