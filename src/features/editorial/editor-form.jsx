"use client";

import { ArrowDown, ArrowUp, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { compressImage } from "./compress-image";

const inputClass = "min-h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2";

function CategoryPicker({ field, value, categories, disabled, business, canPublish, onCreated }) {
  const selected = categories.find((category) => category.id === value);
  const [query, setQuery] = useState(selected?.name ?? "");
  const [selectedId, setSelectedId] = useState(value ?? "");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const visible = categories.filter((category) =>
    category.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function createCategory() {
    const name = newName.trim();
    if (name.length < 2) {
      setMessage("Use at least 2 characters.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const body = new FormData();
    body.set(
      "record",
      JSON.stringify({
        id: crypto.randomUUID(),
        revision: null,
        action: canPublish ? "publish" : "draft",
        fields: { name, description: "", display_order: "0" },
        images: [],
      }),
    );
    try {
      const response = await fetch("/api/admin/editorial/" + business + "/categories", {
        method: "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The category could not be added.");
      const category = { id: result.id, name, publication_status: result.publication_status };
      onCreated(category);
      setSelectedId(category.id);
      setQuery(category.name);
      setNewName("");
      setCreating(false);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid content-start gap-2 sm:col-span-2">
      <label htmlFor={"entry-search-" + field.name} className="text-sm font-semibold">
        {field.label}
      </label>
      <input
        id={"entry-search-" + field.name}
        className={inputClass}
        value={query}
        disabled={disabled}
        placeholder="Type to search categories"
        onChange={(event) => setQuery(event.target.value)}
        role="combobox"
        aria-autocomplete="list"
        aria-controls="category-options"
        aria-expanded="true"
      />
      <input type="hidden" name={field.name} value={selectedId} />
      <div
        id="category-options"
        className="grid max-h-44 gap-1 overflow-y-auto rounded-lg border p-1"
      >
        {visible.map((category) => (
          <button
            key={category.id}
            type="button"
            className="flex min-h-10 items-center justify-between rounded-md px-3 text-left text-sm hover:bg-neutral-100"
            onClick={() => {
              setSelectedId(category.id);
              setQuery(category.name);
            }}
          >
            <span>{category.name}</span>
            {category.publication_status !== "published" && (
              <span className="text-xs text-[var(--muted)]">Draft</span>
            )}
          </button>
        ))}
        {!visible.length && (
          <p className="px-3 py-2 text-sm text-[var(--muted)]">No matching category.</p>
        )}
      </div>
      {!creating ? (
        <button
          type="button"
          className="min-h-10 justify-self-start text-sm font-semibold text-[var(--focus)] underline underline-offset-4"
          onClick={() => setCreating(true)}
          disabled={disabled}
        >
          + Add new category
        </button>
      ) : (
        <div className="grid gap-2 rounded-lg border border-dashed border-[var(--line)] bg-neutral-50 p-3 sm:grid-cols-[1fr_auto]">
          <label className="sr-only" htmlFor="new-category-name">
            New category name
          </label>
          <input
            id="new-category-name"
            className={inputClass}
            value={newName}
            maxLength={100}
            placeholder="New category name"
            onChange={(event) => setNewName(event.target.value)}
          />
          <button
            type="button"
            className="min-h-11 rounded-lg bg-[var(--ink)] px-4 font-semibold text-white"
            onClick={createCategory}
            disabled={busy}
          >
            {busy ? "Adding…" : "Add category"}
          </button>
          {message && <p className="text-sm text-red-800 sm:col-span-2">{message}</p>}
        </div>
      )}
    </div>
  );
}

export function OfferTargetFields({
  initialType,
  initialId,
  targets,
  business,
  disabled,
  isNew = true,
}) {
  const itemType = business === "villa" ? "room_type" : "catalog_item";
  const [targetType, setTargetType] = useState(isNew ? itemType : initialType || itemType);
  const [targetId, setTargetId] = useState(initialId || "");
  const [search, setSearch] = useState("");
  const options =
    targets?.[
      targetType === "category" ? "categories" : business === "villa" ? "rooms" : "items"
    ] ?? [];
  const visible = options.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <fieldset
      disabled={disabled}
      className="grid gap-3 rounded-xl border border-[var(--line)] bg-neutral-50 p-4 sm:col-span-2"
    >
      <legend className="font-bold">Select the item for this offer</legend>
      <label htmlFor="entry-target_type">Applies to</label>
      <select
        id="entry-target_type"
        name="target_type"
        className={inputClass}
        value={targetType}
        onChange={(event) => {
          setTargetType(event.target.value);
          setTargetId("");
          setSearch("");
        }}
      >
        <option value={itemType}>
          {business === "villa" ? "Choose a room" : "Choose an item"}
        </option>
        {business !== "villa" && <option value="category">Choose a category</option>}
        <option value="all">{business === "villa" ? "All rooms" : "All items"}</option>
      </select>
      <input type="hidden" name="target_id" value={targetId} />
      {targetType !== "all" && (
        <>
          <label htmlFor="offer-item-search">Search existing records</label>
          <input
            id="offer-item-search"
            className={inputClass}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name"
          />
          <p className="text-sm">{options.length} records in this business - choose one</p>
          <div className="grid max-h-72 gap-2 overflow-y-auto" aria-label="Offer items">
            {visible.map((item) => (
              <label
                key={item.id}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-white p-3"
              >
                <input
                  type="radio"
                  name="offer_selection"
                  value={item.id}
                  checked={targetId === item.id}
                  required={!targetId}
                  onChange={() => setTargetId(item.id)}
                />
                <span>
                  {item.name} <small>({item.publication_status})</small>
                </span>
              </label>
            ))}
            {!visible.length && (
              <p>No matching records. Add items in this business catalogue first.</p>
            )}
          </div>
          {!targetId && <p className="text-sm">Select a record before saving.</p>}
        </>
      )}
    </fieldset>
  );
}

function EditorField({
  field,
  value,
  categories,
  disabled,
  business,
  canPublish,
  onCategoryCreated,
}) {
  const props = {
    id: "entry-" + field.name,
    name: field.name,
    defaultValue: value,
    required: field.required,
    disabled,
    className: inputClass,
  };
  let control;
  switch (field.type) {
    case "checkbox":
      return (
        <label className="flex min-h-11 items-center gap-3 font-medium" htmlFor={props.id}>
          <input
            id={props.id}
            type="checkbox"
            name={field.name}
            defaultChecked={value}
            className="size-5 accent-[var(--focus)]"
          />
          {field.label}
        </label>
      );
    case "textarea":
      control = <textarea {...props} rows={4} maxLength={field.max} />;
      break;
    case "select":
      control = (
        <select {...props}>
          {Object.entries(field.options).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      );
      break;
    case "category":
      return (
        <CategoryPicker
          field={field}
          value={value}
          categories={categories}
          disabled={disabled}
          business={business}
          canPublish={canPublish}
          onCreated={onCategoryCreated}
        />
      );
    case "money":
      control = (
        <input
          {...props}
          type="text"
          inputMode="decimal"
          pattern="[0-9]{1,10}([.][0-9]{1,2})?"
          maxLength={13}
        />
      );
      break;
    case "integer":
      control = <input {...props} type="number" min={field.min} max={field.max} step={1} />;
      break;
    default:
      control = (
        <input
          {...props}
          type={field.type}
          minLength={field.min}
          maxLength={field.max ?? (field.type === "url" ? 2000 : 254)}
        />
      );
  }
  return (
    <div
      className={"grid content-start gap-2 " + (field.type === "textarea" ? "sm:col-span-2" : "")}
    >
      <label htmlFor={props.id} className="text-sm font-semibold">
        {field.label}
        {field.required ? " *" : ""}
      </label>
      {control}
    </div>
  );
}

export function EditorForm({
  config,
  business,
  section,
  record,
  initialValues,
  initialImages,
  categories,
  access,
  baseHref,
  recordId,
  imagesAvailable,
  offerTargets,
}) {
  const [images, setImages] = useState(() =>
    initialImages.map((image, index) => ({ ...image, previous: index, key: String(index) })),
  );
  const [processing, setProcessing] = useState(false);
  const [imageProgress, setImageProgress] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const imageAbort = useRef(null);
  const failedImages = useRef([]);
  const mounted = useRef(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState(null);
  const [categoryOptions, setCategoryOptions] = useState(categories);
  const localUrls = useRef(new Set());
  const resultError = useRef(null);
  const status = record?.publication_status;
  const published = status === "published";
  const hiddenInCustomEditor = new Set(["target_type", "target_id"]);
  const advanced = config.fields.filter(
    (field) =>
      !hiddenInCustomEditor.has(field.name) &&
      (field.detail || field.type === "checkbox" || field.name === "display_order"),
  );
  const basics = config.fields.filter(
    (field) => !hiddenInCustomEditor.has(field.name) && !advanced.includes(field),
  );

  useEffect(() => {
    const urls = localUrls.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      imageAbort.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function protect(event) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);

  useEffect(() => {
    if (error) resultError.current?.focus();
  }, [error]);

  async function addImages(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    await processImages(files);
  }

  async function processImages(files) {
    if (!files.length || imageAbort.current || saving) return;
    if (files.length + images.length > config.maxImages) {
      setError("You can add up to " + config.maxImages + " images to this record.");
      return;
    }
    const controller = new AbortController();
    imageAbort.current = controller;
    failedImages.current = [];
    setRetryCount(0);
    setError(null);
    setProcessing(true);
    const problems = [];
    try {
      for (const [index, file] of files.entries()) {
        setImageProgress(`Processing image ${index + 1} of ${files.length}`);
        try {
          const derivative = await compressImage(file, config.imageWidth, {
            signal: controller.signal,
          });
          if (!mounted.current) return;
          const url = URL.createObjectURL(derivative.blob);
          localUrls.current.add(url);
          setImages((current) => [
            ...current,
            { ...derivative, originalBytes: file.size, url, alt: "", previous: null, key: url },
          ]);
          setDirty(true);
        } catch (problem) {
          if (controller.signal.aborted) {
            failedImages.current.push(...files.slice(index));
            break;
          }
          failedImages.current.push(file);
          problems.push(`${file.name}: ${problem.message}`);
        }
      }
      if (mounted.current && problems.length) setError(problems.slice(0, 3).join(" "));
    } finally {
      imageAbort.current = null;
      if (mounted.current) {
        setRetryCount(failedImages.current.length);
        setImageProgress(
          controller.signal.aborted ? "Processing stopped. Completed images are kept." : "",
        );
        setProcessing(false);
      }
    }
  }

  function removeImage(index) {
    const image = images[index];
    if (localUrls.current.delete(image.url)) URL.revokeObjectURL(image.url);
    setImages(images.filter((_, position) => position !== index));
    setDirty(true);
  }

  function shiftImage(index, offset) {
    const next = [...images];
    const [image] = next.splice(index, 1);
    next.splice(index + offset, 0, image);
    setImages(next);
    setDirty(true);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving || processing) return;
    const form = new FormData(event.currentTarget);
    const action = event.nativeEvent.submitter?.value ?? (published ? "publish" : "draft");
    if (action !== "unpublish" && images.some((image) => !image.alt.trim())) {
      setError("Add a short description for every image.");
      return;
    }
    setError(null);
    setSaving(true);

    const body = new FormData();
    const fields =
      action === "unpublish"
        ? {}
        : Object.fromEntries(
            config.fields.map((field) => [
              field.name,
              field.type === "checkbox" ? form.has(field.name) : String(form.get(field.name) ?? ""),
            ]),
          );
    body.set(
      "record",
      JSON.stringify({
        id: recordId,
        revision: record?.revision ?? null,
        action,
        fields,
        images:
          action === "unpublish" ? [] : images.map(({ previous, alt }) => ({ previous, alt })),
      }),
    );
    if (action !== "unpublish") {
      images.forEach(({ blob }, index) => {
        if (blob)
          body.set(
            "image-" + index,
            blob,
            blob.type === "image/jpeg" ? "optimized.jpg" : "optimized.webp",
          );
      });
    }

    try {
      const response = await fetch("/api/admin/editorial/" + business + "/" + section, {
        method: "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Save failed. Reload the editor before trying again.");
        return;
      }
      setDirty(false);
      window.setTimeout(
        () => window.location.assign(baseHref + "?edit=" + result.id + "&saved=" + action),
        0,
      );
    } catch {
      setError("The save could not be confirmed. Reload the editor before trying again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} onChange={() => setDirty(true)} className="mt-6">
      {!imagesAvailable && (
        <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          You can save the details below. Image uploads
          {config.table === "villa_room_types" && " and amenities"} will be available after the
          database update.
        </p>
      )}
      {config.table === "offers" && (
        <OfferTargetFields
          isNew={!record}
          initialType={initialValues.target_type}
          initialId={initialValues.target_id}
          targets={offerTargets}
          business={business}
          disabled={saving || !access.write}
        />
      )}
      <fieldset disabled={saving || !access.write} className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-5 text-lg font-bold">{config.label} details</legend>
        {basics.map((field) => (
          <EditorField
            key={field.name}
            field={field}
            value={initialValues[field.name]}
            categories={categoryOptions}
            business={business}
            canPublish={access.publish}
            onCategoryCreated={(category) =>
              setCategoryOptions((current) =>
                [...current.filter((item) => item.id !== category.id), category].sort((a, b) =>
                  a.name.localeCompare(b.name),
                ),
              )
            }
            disabled={!imagesAvailable && field.name === "amenities"}
          />
        ))}
      </fieldset>
      {advanced.length > 0 && (
        <details className="mt-6 rounded-xl border border-[var(--line)] bg-neutral-50 px-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Additional details
          </summary>
          <fieldset disabled={saving || !access.write} className="grid gap-4 pb-4 sm:grid-cols-2">
            <legend className="sr-only">Additional details</legend>
            {advanced.map((field) => (
              <EditorField
                key={field.name}
                field={field}
                value={initialValues[field.name]}
                categories={categoryOptions}
                business={business}
                canPublish={access.publish}
                onCategoryCreated={(category) =>
                  setCategoryOptions((current) =>
                    [...current.filter((item) => item.id !== category.id), category].sort((a, b) =>
                      a.name.localeCompare(b.name),
                    ),
                  )
                }
              />
            ))}
          </fieldset>
        </details>
      )}
      {config.maxImages > 0 && imagesAvailable && (
        <fieldset
          className="mt-8 border-t border-[var(--line)] pt-4"
          disabled={saving || processing || !access.write}
        >
          <legend className="pr-3 text-lg font-bold">Images</legend>
          <p className="text-sm text-[var(--muted)]">
            {images.length} of {config.maxImages} images. The first is the cover. Add a short
            description for each photo.
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            JPEG, PNG, WebP or AVIF, up to 20 MB each. HEIC/HEIF needs exporting first. Only
            optimized copies are uploaded.
          </p>
          {images.length > 0 && (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {images.map((image, index) => (
                <li
                  key={image.key}
                  className="overflow-hidden rounded-xl border border-[var(--line)]"
                >
                  {image.url ? (
                    // Local blob previews and short-lived signed URLs are already compressed.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={image.url}
                      alt={image.alt || "Image preview"}
                      className="aspect-video w-full bg-neutral-100 object-contain"
                    />
                  ) : (
                    <p className="grid aspect-video place-items-center bg-neutral-100 px-3 text-center text-sm">
                      Preview unavailable. Reload to try again.
                    </p>
                  )}
                  <div className="grid gap-2 p-3">
                    <label className="grid gap-1 text-sm font-medium">
                      Image description
                      <input
                        className={inputClass}
                        maxLength={300}
                        value={image.alt}
                        onChange={(event) =>
                          setImages(
                            images.map((item, at) =>
                              at === index ? { ...item, alt: event.target.value } : item,
                            ),
                          )
                        }
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="mr-auto text-[var(--muted)]">
                        {image.originalBytes
                          ? Math.ceil(image.originalBytes / 1024) + " KB → "
                          : ""}
                        {Math.ceil(image.bytes / 1024)} KB
                        {image.width && ` / ${image.width} x ${image.height}px`}
                        {image.originalBytes > image.bytes &&
                          ` / ${Math.round((1 - image.bytes / image.originalBytes) * 100)}% smaller`}
                        {image.whiteBackground && " / JPEG with white background"}
                      </span>
                      <button
                        className="grid size-11 place-items-center rounded-lg border"
                        type="button"
                        onClick={() => shiftImage(index, -1)}
                        disabled={index === 0}
                        aria-label={"Move image " + (index + 1) + " earlier"}
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        className="grid size-11 place-items-center rounded-lg border"
                        type="button"
                        onClick={() => shiftImage(index, 1)}
                        disabled={index === images.length - 1}
                        aria-label={"Move image " + (index + 1) + " later"}
                      >
                        <ArrowDown size={16} />
                      </button>
                      <button
                        className="grid size-11 place-items-center rounded-lg border"
                        type="button"
                        onClick={() => removeImage(index)}
                        aria-label={"Remove image " + (index + 1)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {access.media && images.length < config.maxImages && (
            <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 font-semibold focus-within:outline-2">
              <ImagePlus size={18} aria-hidden="true" /> Add images
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                className="sr-only"
                onChange={addImages}
              />
            </label>
          )}
        </fieldset>
      )}
      {access.write && (
        <div className="editor-save-actions sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 grid gap-2 border-y border-[var(--line)] bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:mx-0 sm:rounded-xl sm:border lg:bottom-0">
          {error && (
            <p
              ref={resultError}
              tabIndex={-1}
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-900"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p role="status" className="text-sm font-medium text-[var(--muted)]">
              {processing
                ? imageProgress || "Compressing images..."
                : saving
                  ? "Saving…"
                  : imageProgress ||
                    (dirty
                      ? "Unsaved changes"
                      : published
                        ? "Published on the website"
                        : "Drafts stay private")}
            </p>
            <div className="flex flex-wrap gap-2">
              {processing && (
                <Button type="button" variant="outline" onClick={() => imageAbort.current?.abort()}>
                  Stop processing
                </Button>
              )}
              {!processing && retryCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => processImages([...failedImages.current])}
                >
                  Retry {retryCount} image(s)
                </Button>
              )}
              {(!published || config.siteKind) && (
                <Button
                  variant="outline"
                  type="submit"
                  value="draft"
                  disabled={saving || processing}
                >
                  Save draft
                </Button>
              )}
              {access.publish && (
                <Button
                  variant="yellow"
                  type="submit"
                  value="publish"
                  disabled={saving || processing}
                >
                  {published ? "Save changes" : "Publish"}
                </Button>
              )}
              {access.publish && published && (
                <Button
                  variant="outline"
                  type="submit"
                  value="unpublish"
                  formNoValidate
                  disabled={saving || processing}
                >
                  Unpublish
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
