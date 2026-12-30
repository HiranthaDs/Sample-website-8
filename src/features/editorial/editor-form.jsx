"use client";

import { getEditorConfig } from "./config";
import { ArrowDown, ArrowUp, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";
import { WorkspaceDialog } from "@/components/admin/workspace-dialog";
import { ItemCardContent } from "@/components/admin/item-card-content";
import { BundleContents } from "./bundle-contents";
import { removeDish } from "./update-price";
import { QuickPrice } from "./quick-price";
import { Button } from "@/components/ui/button";
import { compressImage } from "./compress-image";
import { countryCode, countryFlag, countryOptions } from "@/lib/countries";
import "flag-icons/css/flag-icons.min.css";

const inputClass = "min-h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2";

export function OfferTargetFields({
  initialType,
  initialId,
  targets,
  business,
  disabled,
  onChoose,
  isNew = true,
}) {
  const itemType = business === "villa" ? "room_type" : "catalog_item";
  const [targetType, setTargetType] = useState(isNew ? itemType : initialType || itemType);
  const [targetId, setTargetId] = useState(initialId || "");
  const [search, setSearch] = useState("");
  const searchRef = useRef(null);
  const changeRef = useRef(null);
  const restoreFocus = useRef(false);
  const [collapsed, setCollapsed] = useState(Boolean(isNew && initialId && onChoose));
  useEffect(() => {
    if (restoreFocus.current) {
      (collapsed ? changeRef : searchRef).current?.focus();
      restoreFocus.current = false;
    }
  }, [collapsed]);
  const options =
    targets?.[
      targetType === "category" ? "categories" : business === "villa" ? "rooms" : "items"
    ] ?? [];
  const visible = options.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  const chosen = options.find((item) => item.id === targetId);
  if (collapsed && chosen)
    return (
      <fieldset className="mb-6 rounded-2xl border p-4">
        <legend className="px-2 font-semibold">Offer for</legend>
        {chosen.revision && <QuickPrice key={chosen.id} business={business} item={chosen} />}
        <input type="hidden" name="target_type" value={targetType} />
        <input type="hidden" name="target_id" value={targetId} />
        <div className="flex items-center gap-3">
          <ItemCardContent item={chosen} />
          <button
            type="button"
            className="min-h-11 rounded-full border px-4"
            disabled={disabled}
            ref={changeRef}
            onClick={() => {
              restoreFocus.current = true;
              setCollapsed(false);
              onChoose?.(false);
            }}
          >
            Change selection
          </button>
        </div>
      </fieldset>
    );
  return (
    <fieldset
      disabled={disabled}
      className="grid gap-3 rounded-xl border border-[var(--line)] bg-neutral-50 p-4 sm:col-span-2"
    >
      <legend className="font-bold">
        {business === "villa" ? "Choose a room for this offer" : "Choose an item for this offer"}
      </legend>
      <input type="hidden" name="target_id" value={targetId} />
      {targetType !== "all" && (
        <>
          <label htmlFor="offer-item-search">Search existing records</label>
          <input
            ref={searchRef}
            id="offer-item-search"
            className={inputClass}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name"
          />

          <div className="settings-offer-list" role="radiogroup" aria-label="Offer items">
            {visible.map((item) => (
              <label key={item.id} className="studio-item-card selectable">
                <input
                  type="radio"
                  name="offer_selection"
                  value={item.id}
                  checked={targetId === item.id}
                  required={!targetId}
                  onClick={() => {
                    if (isNew && onChoose && targetId === item.id) {
                      restoreFocus.current = true;
                      setCollapsed(true);
                      onChoose(true);
                    }
                  }}
                  onChange={() => {
                    restoreFocus.current = Boolean(isNew && onChoose);
                    setTargetId(item.id);
                    onChoose?.(true);
                    if (isNew && onChoose) setCollapsed(true);
                  }}
                />
                <ItemCardContent item={item} />
              </label>
            ))}
            {!visible.length && (
              <p>No matching records. Add items in this business catalogue first.</p>
            )}
          </div>
        </>
      )}
      <details className="scope-options" open={targetType !== itemType || undefined}>
        <summary>Other offer targets</summary> <label htmlFor="entry-target_type">Applies to</label>
        <select
          id="entry-target_type"
          name="target_type"
          className={inputClass}
          value={targetType}
          onChange={(event) => {
            setTargetType(event.target.value);
            setTargetId("");
            onChoose?.(event.target.value === "all");
            setSearch("");
          }}
        >
          <option value={itemType}>
            {business === "villa" ? "Choose a room" : "Choose an item"}
          </option>
          {business !== "villa" && <option value="category">Choose a category</option>}
          <option value="all">{business === "villa" ? "All rooms" : "All items"}</option>
        </select>
      </details>
    </fieldset>
  );
}

function fieldGroup(field) {
  if (["target_type", "target_id"].includes(field.name)) return null;
  if (field.name === "contents") return "Package contents";
  if (
    field.type === "money" ||
    ["offer_type", "minimum_quantity", "minimum_nights"].includes(field.name)
  )
    return "Pricing and conditions";
  if (
    field.name.startsWith("max_") ||
    ["amenities", "bed_configuration", "room_size_text"].includes(field.name)
  )
    return "Room and guests";
  if (field.type === "datetime-local" || ["priority", "terms"].includes(field.name))
    return "Schedule and terms";
  if (field.detail) return "Product information";
  if (
    field.type === "checkbox" ||
    field.name === "display_order" ||
    field.name.startsWith("availability_")
  )
    return "Visibility and availability";
  return "Details";
}

function CountrySelect({ props, value }) {
  const [selected, setSelected] = useState(value || "");
  const code = countryCode(selected);
  const selectProps = { ...props };
  delete selectProps.defaultValue;
  return (
    <div className="flex items-center gap-2">
      {code && <span className={"fi fi-" + code.toLowerCase()} aria-hidden="true" />}
      <select
        {...selectProps}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">Choose a country</option>
        {value && !countryOptions.some((country) => country.name === value) && (
          <option value={value}>
            {countryFlag(value)} {value}
          </option>
        )}
        {countryOptions.map((country) => (
          <option key={country.code} value={country.name}>
            {countryFlag(country.code)} {country.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function EditorField({ field, value, categories, disabled, targets, categoryProps }) {
  const props = {
    id: "entry-" + field.name,
    name: field.name,
    defaultValue: value ?? field.defaultValue,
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
    case "country":
      control = <CountrySelect props={props} value={value} />;
      break;
    case "category":
      control = (
        <select {...props} {...categoryProps}>
          {categoryProps && <option value="create">Add new category</option>}
          <option value="">Uncategorized</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
              {category.publication_status === "published"
                ? ""
                : " (" + category.publication_status + ")"}
            </option>
          ))}
        </select>
      );
      break;
    case "contents":
      return (
        <BundleContents
          items={targets?.rooms?.length ? targets.rooms : (targets?.items ?? [])}
          initial={value}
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
  onSaved,
  limitedInitially = false,
  config,
  business,
  section,
  record,
  initialValues,
  initialImages,
  categories: initialCategories,
  access,
  baseHref,
  recordId,
  imagesAvailable,
  offerTargets,
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [expanded, setExpanded] = useState(false);
  const [categoryId, setCategoryId] = useState(initialValues.category_id ?? "");
  const [newCategory, setNewCategory] = useState(null);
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
  const router = useRouter();
  const [saved, setSaved] = useState(null);
  const [offerReady, setOfferReady] = useState(Boolean(record || initialValues.target_id));
  const [advancedOffer, setAdvancedOffer] = useState(Boolean(record));
  const [limited, setLimited] = useState(
    limitedInitially || Boolean(record && initialValues.ends_at),
  );
  const quickOffer = config.table === "offers" && !advancedOffer;
  const localUrls = useRef(new Set());
  const resultError = useRef(null);
  const status = record?.publication_status;
  const published = status === "published";
  const fieldGroups = new Map();
  for (const field of config.fields) {
    const group = fieldGroup(field);
    if (!fieldGroups.has(group)) fieldGroups.set(group, []);
    fieldGroups.get(group).push(field);
  }
  fieldGroups.delete(null);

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
    event.stopPropagation();
    if (saving || processing || saved || (config.table === "offers" && !offerReady)) return;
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
    if (config.table === "offers" && action !== "unpublish" && !limited) {
      fields.ends_at = "infinity";
      fields.terms = "";
    }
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
      if (onSaved) {
        onSaved({
          id: result.id,
          name: fields.name,
          publication_status: action === "publish" ? "published" : "draft",
        });
        return;
      }
      setSaved({ action, id: result.id });
    } catch {
      setError("The save could not be confirmed. Reload the editor before trying again.");
    } finally {
      setSaving(false);
    }
  }

  function continueEditing() {
    router.replace(baseHref + "?edit=" + saved.id);
    router.refresh();
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      onChange={(e) => {
        setDirty(true);
        if (e.target.name === "offer_type" && ["quantity", "long_stay"].includes(e.target.value))
          setAdvancedOffer(true);
      }}
      className="mt-6"
    >
      {newCategory && (
        <WorkspaceDialog title="Add category" onDismiss={() => setNewCategory(null)}>
          <EditorForm
            config={getEditorConfig("cosmetics", "categories")}
            business="cosmetics"
            section="categories"
            recordId={newCategory}
            initialValues={{}}
            initialImages={[]}
            categories={[]}
            access={access}
            imagesAvailable={imagesAvailable}
            onSaved={(category) => {
              setCategories([...categories, category]);
              setCategoryId(category.id);
              setDirty(true);
              setNewCategory(null);
            }}
          />
        </WorkspaceDialog>
      )}
      {!imagesAvailable && (
        <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          You can save the details below. Image uploads
          {config.table === "villa_room_types" && " and amenities"} will be available after the
          database update.
        </p>
      )}
      {config.table === "offers" && (
        <OfferTargetFields
          onChoose={setOfferReady}
          isNew={!record}
          initialType={initialValues.target_type}
          initialId={initialValues.target_id}
          targets={offerTargets}
          business={business}
          disabled={saving || !access.write}
        />
      )}
      <fieldset
        disabled={config.table === "offers" && !offerReady}
        hidden={config.table === "offers" && !offerReady}
      >
        {config.table === "offers" && (
          <button
            className="settings-section-button"
            type="button"
            aria-pressed={advancedOffer}
            onClick={() => setAdvancedOffer(!advancedOffer)}
          >
            {advancedOffer ? "Quick offer" : "All offer details"}
          </button>
        )}
        {config.table === "offers" && (
          <label className="settings-section-button">
            <input
              type="checkbox"
              checked={limited}
              onChange={(e) => setLimited(e.target.checked)}
            />
            Limited time offer
          </label>
        )}
        {Array.from(fieldGroups, ([group, fields]) => (
          <fieldset
            className="settings-editor-group"
            key={group}
            hidden={config.table === "offers" && group === "Schedule and terms" && !limited}
            disabled={saving || !access.write}
          >
            <legend>
              {group === "Product information" ? (
                <button
                  type="button"
                  aria-expanded={expanded}
                  className="settings-section-button"
                  onClick={() => setExpanded(!expanded)}
                >
                  {section === "menu" ? "Dish information" : group} {expanded ? "−" : "+"}
                </button>
              ) : (
                group
              )}
            </legend>
            <div
              style={group === "Product information" && !expanded ? { display: "none" } : undefined}
            >
              {fields.map((field) => (
                <div
                  key={field.name}
                  hidden={
                    quickOffer &&
                    ![
                      "title",
                      "short_description",
                      "terms",
                      "offer_type",
                      "offer_value",
                      "starts_at",
                      "ends_at",
                      "homepage_visible",
                    ].includes(field.name)
                  }
                >
                  <EditorField
                    key={field.name}
                    field={field}
                    value={initialValues[field.name]}
                    categoryProps={
                      section === "products" && access.write
                        ? {
                            value: categoryId,
                            defaultValue: undefined,
                            onChange: (e) =>
                              e.target.value === "create"
                                ? setNewCategory(crypto.randomUUID())
                                : setCategoryId(e.target.value),
                          }
                        : undefined
                    }
                    categories={categories}
                    targets={offerTargets}
                    disabled={
                      (!imagesAvailable && field.name === "amenities") ||
                      (config.table === "offers" && !limited && field.name === "ends_at")
                    }
                  />
                </div>
              ))}
            </div>
          </fieldset>
        ))}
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
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => imageAbort.current?.abort()}
                  >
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
      </fieldset>
      {record &&
        ["rooms", "products", "menu"].includes(section) &&
        access.write &&
        (!published || access.publish) && (
          <button
            type="button"
            disabled={saving}
            className="settings-section-button"
            onClick={async () => {
              if (
                !confirm(
                  "Delete " + initialValues.name + " from this catalogue? History will be kept.",
                )
              )
                return;
              setSaving(true);
              try {
                const result = await removeDish(record.id, record.revision, business);
                if (result.error) setError(result.error);
                else {
                  setDirty(false);
                  router.replace(baseHref);
                  router.refresh();
                }
              } catch {
                setError("Refresh to confirm deletion.");
              } finally {
                setSaving(false);
              }
            }}
          >
            Delete {initialValues.name}
          </button>
        )}
      {saved && (
        <WorkspaceDialog
          success
          title={
            saved.action === "draft"
              ? "Draft saved"
              : saved.action === "unpublish"
                ? "Removed from website"
                : config.label + " published"
          }
          onDismiss={continueEditing}
        >
          <p>Your changes have been saved to this workspace.</p>
          <div className="workspace-dialog-actions">
            <Button type="button" variant="outline" onClick={continueEditing}>
              Continue editing
            </Button>
            <Button
              type="button"
              variant="yellow"
              onClick={() => {
                router.push("/admin/" + business);
                router.refresh();
              }}
            >
              Back to Overview
            </Button>
          </div>
        </WorkspaceDialog>
      )}
    </form>
  );
}
