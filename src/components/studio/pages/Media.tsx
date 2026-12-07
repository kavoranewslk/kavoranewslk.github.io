"use client";

import { useRef, useState } from "react";
import { SUPABASE } from "@/lib/config";
import { useLoad, useStudio } from "../StudioContext";
import { sb, uploadImage } from "../lib/sb";
import { errMsg } from "../lib/util";
import { Loading, Spin, useUI } from "../ui/UI";

interface FileObj {
  id: string | null;
  name: string;
  metadata?: { size?: number };
}

export function Media() {
  const { me } = useStudio();
  const { toast, confirm } = useUI();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const { data, error, loading, reload } = useLoad(async () => {
    const { data, error } = await sb()
      .storage.from(SUPABASE.bucket)
      .list("uploads", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    if (error) throw error;
    return ((data as FileObj[]) || []).filter((f) => f.id).map((f) => ({ ...f, url: sb().storage.from(SUPABASE.bucket).getPublicUrl(`uploads/${f.name}`).data.publicUrl }));
  });

  async function upload(files: File[]) {
    setBusy(true);
    let ok = 0;
    for (const f of files) {
      try {
        await uploadImage(f);
        ok++;
      } catch (err) {
        toast(`${f.name}: ${errMsg(err)}`, "bad");
      }
    }
    setBusy(false);
    if (ok) toast(`${ok} image(s) uploaded ✓`, "ok");
    reload();
  }

  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? <Spin /> : "⬆"} Upload images
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files || [])];
            e.target.value = "";
            if (files.length) upload(files);
          }}
        />
        <span className="muted small">Images are auto-resized to max 1600px (WebP). Click “Copy” to use an image anywhere.</span>
      </div>
      <div className="mgrid">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          error
        ) : !data?.length ? (
          <div className="card empty" style={{ gridColumn: "1/-1" }}>
            <b>🖼</b>No images uploaded yet
          </div>
        ) : (
          data.map((f) => (
            <div className="mitem" key={f.name}>
              <a href={f.url} target="_blank" rel="noopener">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" loading="lazy" />
              </a>
              <small>
                {f.name} · {Math.round((f.metadata?.size || 0) / 1024)} KB
              </small>
              <div>
                <button
                  className="btn sm"
                  style={{ flex: 1 }}
                  onClick={async () => {
                    await navigator.clipboard.writeText(f.url);
                    toast("URL copied ✓", "ok");
                  }}
                >
                  Copy URL
                </button>
                {me.role !== "writer" && (
                  <button
                    className="btn sm danger"
                    onClick={async () => {
                      if (!(await confirm("Delete image?", "Articles using this image will show no picture."))) return;
                      const { error } = await sb().storage.from(SUPABASE.bucket).remove([`uploads/${f.name}`]);
                      if (error) toast(error.message, "bad");
                      else {
                        toast("Deleted", "ok");
                        reload();
                      }
                    }}
                  >
                    🗑
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
