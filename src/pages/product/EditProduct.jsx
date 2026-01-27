import React, { useEffect, useState, useRef } from "react";
import {
  Dialog,
  DialogHeader,
  DialogBody,
  DialogFooter,
  Card,
  Typography,
  Input,
  Textarea,
  Button,
  Spinner,
  Select,
  Option,
  Switch,
} from "@material-tailwind/react";
import { PhotoIcon, XMarkIcon } from "@heroicons/react/24/outline";
import api from "@/utils/base_url";
import toast from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";

/* 🔹 Styled File Input with Preview (same as Category) */

export const handleNumericInput = ({
  e,
  fieldName,
  handleChange,
  min = 1,
  max = 100,
  allowDecimal = false,
  preventZero = true,
}) => {
  let value = e.target.value;

  // 🧹 Remove leading zeros (e.g. 00010 -> 10)
  if (value.length > 1 && value.startsWith("0")) {
    value = value.replace(/^0+/, "");
  }

  // ❌ Prevent 0 if not allowed
  if (preventZero && value === "0") return;

  // ✅ Parse number safely
  const num = Number(value);

  // ❌ Ignore if out of range or invalid number
  if (value !== "" && (isNaN(num) || num < min || num > max)) return;

  // ❌ Disallow decimals if not allowed
  if (!allowDecimal && value.includes(".")) return;

  // ✅ Update parent form
  handleChange({ target: { name: fieldName, value } });
};

function StyledFileInput({
  label,
  name,
  value,
  onChange,
  required,
  error,
  helperText,
  accept = "image/jpeg,image/png,image/webp",
  existingFileName = "",
}) {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState(value?.name || existingFileName || "");
  const [preview, setPreview] = useState(null);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    if (value instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(value);
    } else {
      setPreview(null);
    }
    setFileName(value?.name || existingFileName || "");
  }, [value, existingFileName]);

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    setFileName(file ? file.name : "");
    onChange({ target: { name, files: file ? [file] : null } });
  };

  const floated = focused || fileName;

  return (
    <div className="relative w-full">
      <label
        className={`absolute left-3 px-1 transition-all duration-200 bg-white text-gray-600 z-10
        ${floated ? "-top-2.5 text-xs" : "top-2.5 text-sm"}`}
      >
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>

      <div
        className={`border rounded-md px-3 py-2.5 flex items-center gap-2 bg-white cursor-pointer transition-all duration-200 ${focused
          ? "border-gray-800 shadow-sm"
          : error
            ? "border-red-500"
            : "border-gray-300"
          }`}
        onClick={() => inputRef.current?.click()}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(true)}
        tabIndex={0}
      >
        {!fileName && <PhotoIcon className="h-5 w-5 text-blue-gray-400" />}

        {preview && (
          <img
            src={preview}
            alt="preview"
            className="h-7 w-7 object-cover rounded"
          />
        )}

        <span
          className={`text-blue-gray-700 text-sm truncate flex-1 ${!fileName ? "text-blue-gray-400" : ""
            }`}
        >
          {fileName || "Choose image..."}
        </span>

        {fileName && (
          <button
            type="button"
            className="ml-auto rounded-full p-1 hover:bg-red-100"
            onClick={(e) => {
              e.stopPropagation();
              setFileName("");
              setPreview(null);
              if (inputRef.current) inputRef.current.value = "";
              onChange({ target: { name, files: null } });
            }}
          >
            <XMarkIcon className="h-4 w-4 text-red-500" />
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleInputChange}
        required={required}
      />

      {error && (
        <Typography variant="small" color="red" className="mt-1">
          {helperText}
        </Typography>
      )}
    </div>
  );
}

/* 🔹 Edit Product Component */
export default function EditProduct({ open, handleOpenClose, productId, refresh }) {
  const { authData } = useAuth();
  const admin = authData?.admin;
  const [form, setForm] = useState({
    product_name: "",
    product_description: "",
    category: "",
    price: "",
    stock_quantity: "",
    quantity: "",
    quantity_unit: "",
    product_image: null,
    is_available: false,
  });
  const [existingImage, setExistingImage] = useState(null);
  const [existingFileName, setExistingFileName] = useState("");
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errors, setErrors] = useState({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!open || !productId) return;

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [productRes, categoryRes] = await Promise.all([
          api.get(`product/${productId}/`),
          api.get("categories/"),
        ]);

        const productData = productRes.data.data;
        setForm({
          product_name: productData.product_name,
          product_description: productData.product_description,
          category: String(productData.category),
          price: productData.price,
          quantity: productData.quantity,
          quantity_unit: productData.quantity_unit,
          stock_quantity: productData.stock_quantity,
          product_image: null,
          is_available: productData.is_available || false,
        });
        setExistingImage(productData.product_image);
        setExistingFileName(productData.product_image?.split("/").pop() || "");
        setCategories(categoryRes.data.data);
      } catch (err) {
        toast.error("Error loading product details");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [productId, open]);

  const handleChange = (e) => {
    const { name, value, files, type, checked } = e.target;

    // Prevent negative values for specific numeric fields
    const numericFields = ["price", "stock_quantity", "quantity"];
    if (numericFields.includes(name)) {
      const numValue = Number(value);
      if (numValue < 0) return; // Block negative input
    }

    if (name === "product_image") {
      setForm((prev) => ({ ...prev, product_image: files?.[0] || null }));
    } else if (type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: checked }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!form.product_name.trim()) newErrors.product_name = "Product name is required.";
    if (!form.category) newErrors.category = "Category is required.";
    if (!form.price || parseFloat(form.price) <= 0)
      newErrors.price = "Price must be greater than zero.";
    if (!form.quantity_unit) newErrors.quantity_unit = "Quantity unit is required.";
    if (!form.quantity)
      newErrors.quantity = "Quantity is required.";
    else if (parseFloat(form.quantity) < 0)
      newErrors.quantity = "Quantity cannot be negative.";
    if (!form.stock_quantity)
      newErrors.stock_quantity = "Stock quantity is required.";
    else if (parseInt(form.stock_quantity) < 0)
      newErrors.stock_quantity = "Stock quantity cannot be negative.";

    // Optional: validate image only if replaced
    if (
      form.product_image &&
      !["image/jpeg", "image/png", "image/webp"].includes(form.product_image.type)
    ) {
      newErrors.product_image = "Only JPEG, PNG, or WEBP images are allowed.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error(Object.values(newErrors)[0]); // show first error
      return false;
    }

    return true;
  };



  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      const payload = new FormData();
      payload.append("product_name", form.product_name);
      payload.append("product_description", form.product_description);
      payload.append("category", form.category);
      payload.append("price", form.price);
      payload.append("quantity", form.quantity);
      payload.append("quantity_unit", form.quantity_unit);
      payload.append("stock_quantity", form.stock_quantity);
      payload.append("is_available", form.is_available);
      payload.append("updated_by", admin.user_id);
      if (form.product_image)
        payload.append("product_image", form.product_image);

      const res = await api.put(`product/${productId}/`, payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success(res.data?.message || "Product updated successfully!");
      setTimeout(() => {
        handleOpenClose(false);
        refresh?.();
      }, 1000);
    } catch (err) {
      console.error(err);
      toast.error("Error updating product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setIsCancelling(true);
    setTimeout(() => {
      handleOpenClose(false);
      setIsCancelling(false);
    }, 500);
  };

  const imageUrl = existingImage || null;
  return (
    <Dialog open={open} handler={handleOpenClose} size="lg">
      <Card className="p-6 rounded-2xl shadow-lg">
        <DialogHeader className="justify-center">
          <Typography variant="h5" color="blue-gray" className="font-semibold">
            Edit Product
          </Typography>
        </DialogHeader>

        <DialogBody className="max-h-[65vh] overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="blue" />
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              <Input
                label="Product Name"
                name="product_name"
                value={form.product_name}
                onChange={handleChange}
                required
              />

              <Select
                label={
                  <span>
                    Select Category <span className="text-red-500">*</span>
                  </span>
                }
                value={String(form.category)}
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, category: val }))
                }
                required
              >
                {categories.map((cat) => (
                  <Option key={cat.id} value={String(cat.id)}>
                    {cat.category_name}
                  </Option>
                ))}
              </Select>
              <StyledFileInput
                label="Product Image"
                name="product_image"
                value={form.product_image}
                onChange={handleChange}
                required
                existingFileName={existingFileName}
                error={
                  form.product_image &&
                  !["image/jpeg", "image/png", "image/webp"].includes(
                    form.product_image.type
                  )
                }
                helperText="Only JPEG, PNG, or WEBP images allowed"
              />

              <Input
                label="Price"
                name="price"
                type="number"
                min="1"
                value={form.price}
                onChange={(e) =>
                  handleNumericInput({
                    e,
                    fieldName: "price",
                    handleChange,
                    min: 1,
                    max: 10000,
                    allowDecimal: false,
                    preventZero: true,
                  })
                }
                error={!!errors.price}

                required
              />

              <Select
                label={
                  <span>
                    Quantity Unit <span className="text-red-500">*</span>
                  </span>
                }
                value={form.quantity_unit}
                onChange={(val) => {
                  setForm((prev) => ({
                    ...prev,
                    quantity_unit: val,
                    quantity: val === "piece" ? "1" : "", // ✅ auto-set 1 for piece
                  }));
                }}
                required
                className="w-full"
                containerProps={{ className: "w-full" }}
              >
                {["ml", "liter", "g", "kg", "piece", "pack"].map((unit) => (
                  <Option key={unit} value={unit}>
                    {unit.toUpperCase()}
                  </Option>
                ))}
              </Select>


              <Input
                label={`Quantity${form.quantity_unit
                  ? ` (${form.quantity_unit.toUpperCase()})`
                  : ""
                  }`}
                name="quantity"
                type="number"
                step={["liter", "kg"].includes(form.quantity_unit) ? "0.01" : "1"}
                min="1"
                value={form.quantity}
                onChange={(e) => {
                  let limits = { min: 1, max: 1000, allowDecimal: false };

                  switch (form.quantity_unit) {
                    case "ml":
                      limits = { min: 1, max: 999, allowDecimal: false };
                      break;
                    case "liter":
                      limits = { min: 1, max: 99.99, allowDecimal: true };
                      break;
                    case "g":
                      limits = { min: 1, max: 999, allowDecimal: false };
                      break;
                    case "kg":
                      limits = { min: 1, max: 99.99, allowDecimal: true };
                      break;
                    case "pack":
                      limits = { min: 1, max: 1000, allowDecimal: false };
                      break;
                    default:
                      limits = { min: 1, max: 1000 };
                  }

                  handleNumericInput({
                    e,
                    fieldName: "quantity",
                    handleChange,
                    ...limits,
                    preventZero: true,
                  });
                }}
                error={!!errors.quantity}
                onKeyDown={(e) => {
                  if (["e", "E", "+", "-"].includes(e.key)) e.preventDefault();
                }}
                required
                disabled={!form.quantity_unit} // disable until unit is selected
                readOnly={form.quantity_unit === "piece"} // lock for piece
                className={`w-full transition-all ${form.quantity_unit === "piece"
                  ? "cursor-not-allowed bg-gray-50 text-gray-700"
                  : ""
                  }`}
                crossOrigin=""

              />


              <Input
                label="Stock Quantity"
                name="stock_quantity"
                type="number"
                min="1"
                max="100"
                value={form.stock_quantity}
                onChange={(e) =>
                                handleNumericInput({
                                  e,
                                  fieldName: "stock_quantity",
                                  handleChange,
                                  min: 1,
                                  max: 100,
                                  allowDecimal: false,
                                  preventZero: true,
                                })
                              }
                error={!!errors.stock_quantity}
                required
              />

              {/* <div className="flex items-center justify-start  gap-3">
                <Switch
                  id="is_available"
                  name="is_available"
                  checked={form.is_available}
                  onChange={handleChange}
                />
                <label
                  htmlFor="is_available"
                  className="text-sm font-medium text-gray-700"
                >
                  Available
                </label>
              </div> */}

              <div className="md:col-span-2">
                <Textarea
                  label="Description"
                  name="product_description"
                  value={form.product_description}
                  onChange={handleChange}
                  rows={4}
                  maxLength={3000}
                />
                <Typography
                  variant="small"
                  color="gray"
                  className="text-right mt-1 text-xs"
                >
                  {form.product_description.length}/3000
                </Typography>
              </div>

              {imageUrl && !form.product_image && (
                <div className="md:col-span-2">
                  <p className="mb-2 font-medium">Current Image:</p>
                  <div className="w-72 h-48 border border-gray-300 rounded-md flex items-center justify-center bg-gray-50 overflow-hidden">
                    <img
                      src={imageUrl}
                      alt="Product"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                </div>
              )}
            </form>
          )}
        </DialogBody>

        <DialogFooter className="flex justify-center gap-4">
          <Button
            variant="outlined"
            color="blue-gray"
            onClick={handleCancel}
            disabled={isCancelling || isSubmitting}
          >
            {isCancelling ? "Cancelling..." : "Cancel"}
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            color="gray"
            disabled={isSubmitting || isLoading}
            className="flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <Spinner size="sm" color="white" />
            ) : (
              "Update Product"
            )}
          </Button>
        </DialogFooter>
      </Card>
    </Dialog>
  );
}
