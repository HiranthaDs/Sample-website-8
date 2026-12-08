/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";

import { editorialPermissions } from "../../src/features/editorial/admin-data";
import { getEditorConfig } from "../../src/features/editorial/config";
import { saveEditorRecord } from "../../src/features/editorial/save-record";

vi.mock("server-only", () => ({}));

const business = { id: "f0000000-0000-4000-8000-000000000001", code: "restaurant" };
const id = "f0000000-0000-4000-8000-000000000002";
const adminId = "f0000000-0000-4000-8000-000000000003";
const config = getEditorConfig("restaurant", "events");
const access = { write: true, publish: true, media: true };
const webp = Uint8Array.from(
  Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAABQAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64"),
);

function post(fields = {}, withFile = true) {
  const form = new FormData();
  form.set(
    "record",
    JSON.stringify({
      id,
      revision: null,
      action: "draft",
      fields: {
        title: "Test event",
        description: "Test description",
        price: "",
        terms: "",
        display_order: "0",
        event_at: "",
      },
      images: [{ previous: null, alt: "Test image" }],
      ...fields,
    }),
  );
  if (withFile) form.set("image-0", new Blob([webp], { type: "image/webp" }), "optimized.webp");
  return new Request("http://localhost/api/admin/editorial/restaurant/events", {
    method: "POST",
    body: form,
  });
}

function setup(existing = null, schemaError = null) {
  const operations = [];
  const upload = vi.fn(async (path, file) => {
    operations.push({ type: "upload", path, file });
    return { error: null };
  });
  const copy = vi.fn(async (source, target, options) => {
    operations.push({ type: "copy", source, target, options });
    return { error: null };
  });
  const remove = vi.fn(async () => ({ error: null }));
  const chain = {
    eq: vi.fn(() => chain),
    limit: vi.fn(async () => ({ error: schemaError })),
    maybeSingle: vi.fn(async () => ({ data: existing, error: null })),
  };
  let saveResult = { data: { id, revision: 1, publication_status: "draft" }, error: null };
  const write = {
    eq: vi.fn(() => write),
    select: vi.fn(() => write),
    maybeSingle: vi.fn(async () => saveResult),
  };
  const capture = (type) =>
    vi.fn((row) => {
      operations.push({ type, row });
      return write;
    });
  const table = {
    select: vi.fn(() => chain),
    insert: capture("insert"),
    update: capture("update"),
  };
  const admin = {
    userId: adminId,
    supabase: {
      from: vi.fn(() => table),
      storage: { from: vi.fn(() => ({ upload, copy, remove })) },
    },
  };
  return {
    admin,
    operations,
    write,
    upload,
    copy,
    remove,
    fail: (result) => {
      saveResult = result;
    },
  };
}

describe("save editorial records", () => {
  it("lets a password-authenticated owner edit, while retaining the temporary-password gate", async () => {
    const claims = { aal: "aal1", app_metadata: {} };
    const role = { isSuperAdmin: true, claims };
    expect(await editorialPermissions(role, business.id, config)).toEqual({
      read: true,
      write: true,
      publish: true,
      media: true,
    });
    expect(
      (
        await editorialPermissions(
          {
            ...role,
            claims: { ...claims, app_metadata: { must_change_password: true } },
          },
          business.id,
          config,
        )
      ).write,
    ).toBe(false);
  });

  it("saves text-only room details on the earlier schema and blocks media before uploading", async () => {
    const workspace = { ...business, code: "villa" };
    const editor = getEditorConfig("villa", "rooms");
    const values = Object.fromEntries(
      editor.fields.map((field) => [
        field.name,
        field.type === "checkbox" ? false : String(field.defaultValue ?? ""),
      ]),
    );
    Object.assign(values, {
      name: "Test room",
      regular_nightly_rate: "150.00",
      max_guests: "2",
      max_adults: "2",
    });
    const { admin, operations, upload } = setup(null, { code: "42703" });

    const result = await saveEditorRecord(
      post({ fields: values, images: [] }, false),
      admin,
      workspace,
      editor,
      access,
    );
    expect(result.data.id).toBe(id);
    expect(operations[0].row).not.toHaveProperty("editorial_images");
    expect(operations[0].row).not.toHaveProperty("amenities");

    const blocked = await saveEditorRecord(
      post({ fields: values }),
      admin,
      workspace,
      editor,
      access,
    );
    expect(blocked.status).toBe(503);
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads an optimized file to the private bucket before saving a draft", async () => {
    const { admin, operations } = setup();
    const result = await saveEditorRecord(post(), admin, business, config, access);
    expect(result.data.id).toBe(id);
    expect(operations.map(({ type }) => type)).toEqual(["upload", "insert"]);
    expect(admin.supabase.storage.from).toHaveBeenCalledWith("yellow-girl-drafts");
    const row = operations[1].row;
    expect(row.published_content).toBeUndefined();
    expect(row.draft_content.images[0]).toEqual({
      alt: "Test image",
      bytes: webp.length,
      width: 1,
      height: 1,
      bucket: "yellow-girl-drafts",
      path: operations[0].path,
    });
  });

  it("copies draft media to a new public path and keeps a revision-checked published snapshot", async () => {
    const old = {
      id,
      revision: 1,
      section_key: "editor-" + id,
      publication_status: "draft",
      draft_content: {
        images: [
          {
            alt: "Test image",
            width: 1,
            height: 1,
            bytes: webp.length,
            bucket: "yellow-girl-drafts",
            path: business.id + "/" + id + "/1/main.webp",
          },
        ],
      },
    };
    const { admin, operations, write } = setup(old);
    await saveEditorRecord(
      post(
        { action: "publish", revision: 1, images: [{ previous: 0, alt: "Published alt" }] },
        false,
      ),
      admin,
      business,
      config,
      access,
    );
    expect(operations.map(({ type }) => type)).toEqual(["copy", "update"]);
    expect(operations[0].options).toEqual({ destinationBucket: "yellow-girl-public" });
    expect(operations[0].target).not.toBe(operations[0].source);
    const row = operations[1].row;
    expect(row.publication_status).toBe("published");
    expect(row.published_revision).toBe(2);
    expect(row.published_content.images[0]).toMatchObject({
      bucket: "yellow-girl-public",
      alt: "Published alt",
    });
    expect(write.eq).toHaveBeenCalledWith("revision", 1);
  });

  it("rejects too many images without uploading anything, and cleans an upload after a definitive conflict", async () => {
    const { admin, upload, remove, fail } = setup();
    const images = Array.from({ length: 2 }, () => ({ previous: null, alt: "Test" }));
    expect((await saveEditorRecord(post({ images }), admin, business, config, access)).status).toBe(
      400,
    );
    expect(upload).not.toHaveBeenCalled();
    fail({ data: null, error: { code: "23505" } });
    expect((await saveEditorRecord(post(), admin, business, config, access)).status).toBe(409);
    expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
  });
});
