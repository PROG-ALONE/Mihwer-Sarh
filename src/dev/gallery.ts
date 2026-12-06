import "./gallery.css";
import {
  button,
  card,
  dialog,
  emptyState,
  errorState,
  el,
  field,
  listRow,
  segmentedControl,
  skeleton,
  toast
} from "../ui/elements";

export function mountGallery(documentRoot: Document = document): void {
  if (documentRoot.querySelector(".mihwar-gallery")) return;
  const panel = el("section", {
    className: "mihwar-ui mihwar-gallery",
    attrs: { role: "dialog", "aria-modal": "false", "aria-label": "معرض مكونات المرحلة ب", dir: "rtl" }
  });

  const close = button({
    label: "إغلاق المعرض",
    variant: "ghost",
    onClick: () => panel.remove()
  });

  const input = el("input", { attrs: { id: "gallery-title", type: "text", placeholder: "عنوان المهمة" } });
  const habits = segmentedControl({
    label: "الوضع",
    items: [
      { value: "tasks", label: "المهام" },
      { value: "habits", label: "العادات" }
    ],
    selected: "tasks",
    onChange: (value) => toast(`الوضع المختار: ${value}`, "info")
  });

  panel.append(
    el("header", { className: "mihwar-gallery__head" }, [
      el("div", {}, [
        el("h1", { text: "معرض مكونات المرحلة ب" }),
        el("p", { text: "بيئة تطوير فقط — ليست شاشة منتج، ولا تغيّر أي تبويب أو بيانات." })
      ]),
      close
    ]),
    el("div", { className: "mihwar-gallery__grid" }, [
      card({
        title: "الأزرار",
        content: el("div", { className: "mihwar-gallery__row" }, [
          button({ label: "حفظ", variant: "primary", onClick: () => toast("تم الحفظ", "success") }),
          button({ label: "إلغاء", variant: "secondary" }),
          button({ label: "حذف", variant: "danger", onClick: () => toast("تعذر الحذف", "error") })
        ])
      }),
      card({
        title: "الحقول",
        content: field({
          label: "العنوان",
          control: input,
          hint: "حقل تطويري فقط",
          error: "هذا تنبيه تجريبي"
        })
      }),
      card({ title: "الأوضاع", content: habits }),
      card({
        title: "الحالات",
        content: el("div", { className: "mihwar-gallery__stack" }, [
          skeleton({ lines: 2, label: "تحميل تجريبي" }),
          emptyState({ title: "لا عناصر", description: "حالة فراغ تجريبية" }),
          errorState({ message: "خطأ تجريبي", retry: () => toast("إعادة المحاولة", "info") })
        ])
      }),
      card({
        title: "الصفوف",
        content: el("div", { className: "mihwar-gallery__stack" }, [
          listRow({ primary: "صلاة الفجر", meta: "٠٥:١٢", checked: true }),
          listRow({ primary: "مراجعة أسبوعية", meta: "اليوم" })
        ])
      }),
      card({
        title: "النوافذ",
        content: button({
          label: "فتح نافذة",
          variant: "secondary",
          onClick: () => {
            const modal = dialog({ title: "نافذة تجريبية", content: "محتوى داخل نافذة المرحلة ب." });
            documentRoot.body.append(modal.element);
            modal.element.addEventListener("close", () => modal.element.remove());
            modal.open();
          }
        })
      })
    ])
  );

  documentRoot.body.append(panel);
}
