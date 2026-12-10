import csv
from pathlib import Path
from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter


def parse_price(raw_value: str):
    cleaned = (raw_value or "").strip()
    if not cleaned:
        return None
    try:
        return int(float(cleaned))
    except ValueError:
        return None


def format_idr_price(price: int | None):
    if price is None:
        return "Belum tersedia"
    return "Rp" + f"{price:,}".replace(",", ".")


def load_product_documents(catalog_path: Path):
    documents: list[Document] = []
    valid_product_ids: set[str] = set()

    with catalog_path.open(encoding="utf-8", newline="") as csv_file:
        for row in csv.DictReader(csv_file):
            product_id = row["id"].strip()
            valid_product_ids.add(product_id)
            price = parse_price(row.get("harga_idr", ""))

            specification_entries = [
                ("Jenis kamera", row.get("jenis_kamera")),
                ("Bentuk fisik", row.get("bentuk_fisik")),
                ("Varian", row.get("varian")),
                ("Resolusi", row.get("resolusi")),
                ("Sensor", row.get("sensor")),
                ("Lensa", row.get("lensa")),
                ("Pan / tilt", row.get("pan_tilt")),
                ("Video", row.get("video")),
                ("Penglihatan malam", row.get("penglihatan_malam")),
                ("Koneksi", row.get("koneksi")),
                ("Penyimpanan", row.get("penyimpanan")),
                ("Daya", row.get("daya")),
                ("Dimensi", row.get("dimensi")),
                ("Berat", row.get("berat")),
                ("Status", row.get("status")),
                ("Catatan", row.get("catatan")),
            ]
            specifications_text = "; ".join(
                f"{label}: {value}"
                for label, value in specification_entries
                if value
            )

            content = (
                f"Produk: {row['merek']} {row['nama']} ({row['megapiksel']})\n"
                f"ID Produk: {product_id}\n"
                f"Penempatan: {row['penempatan']}\n"
                f"Harga referensi: {format_idr_price(price)}\n"
                f"Lokasi etalase 3D: {row.get('lokasi_etalase') or 'Hanya di katalog'}\n"
                f"Deskripsi: {row.get('deskripsi', '')}\n"
                f"Spesifikasi: {specifications_text}."
            )

            metadata: dict[str, str | int | bool] = {
                "chunk_id": f"prod:{product_id}",
                "doc_type": "product",
                "product_id": product_id,
                "merek": row["merek"],
                "nama": row["nama"],
                "penempatan": row["penempatan"],
                "etalase_3d": row.get("etalase_3d") == "Ya",
                "source": "produk-katalog.csv",
            }
            if price is not None:
                metadata["harga_idr"] = price

            documents.append(Document(page_content=content, metadata=metadata))

    return documents, valid_product_ids


def load_showroom_map_documents(map_path: Path):
    documents: list[Document] = []

    with map_path.open(encoding="utf-8", newline="") as csv_file:
        for row_index, row in enumerate(csv.DictReader(csv_file)):
            content = (
                f"Peta Showroom 3D - {row['zona']} ({row['posisi']}): "
                f"{row['nama']} ({row['tipe_objek']}, kategori {row['kategori']}). "
                f"ID Produk: {row['id_produk'] or '-'}. {row['keterangan']}"
            )
            documents.append(
                Document(
                    page_content=content,
                    metadata={
                        "chunk_id": f"map:{row_index}",
                        "doc_type": "table",
                        "product_id": row["id_produk"] or "",
                        "source": "peta-etalase.csv",
                    },
                )
            )

    return documents


def load_microsd_documents(microsd_path: Path):
    documents: list[Document] = []

    with microsd_path.open(encoding="utf-8", newline="") as csv_file:
        for row_index, row in enumerate(csv.DictReader(csv_file)):
            content = (
                f"Estimasi Rekaman microSD - {row['resolusi']} ({row['kompresi']}): "
                f"konsumsi {row['konsumsi_harian_gb']} GB/hari. "
                f"64 GB: {row['kapasitas_64gb_hari']} hari; "
                f"128 GB: {row['kapasitas_128gb_hari']} hari; "
                f"256 GB: {row['kapasitas_256gb_hari']} hari; "
                f"512 GB: {row['kapasitas_512gb_hari']} hari. "
                f"Catatan: {row['catatan']}"
            )
            documents.append(
                Document(
                    page_content=content,
                    metadata={
                        "chunk_id": f"microsd:{row_index}",
                        "doc_type": "table",
                        "source": "estimasi-microsd.csv",
                    },
                )
            )

    return documents


def load_lens_documents(lens_path: Path):
    documents: list[Document] = []

    with lens_path.open(encoding="utf-8", newline="") as csv_file:
        for row_index, row in enumerate(csv.DictReader(csv_file)):
            content = (
                f"Panduan Lensa {row['panjang_fokus_mm']} mm: "
                f"sudut pandang horizontal {row['sudut_pandang_horizontal']}, "
                f"karakteristik {row['karakteristik']}. "
                f"Cocok untuk: {row['cocok_untuk']}. Catatan: {row['catatan']}"
            )
            documents.append(
                Document(
                    page_content=content,
                    metadata={
                        "chunk_id": f"lens:{row_index}",
                        "doc_type": "table",
                        "source": "panduan-lensa.csv",
                    },
                )
            )

    return documents


def load_guide_documents(guide_path: Path):
    markdown_text = guide_path.read_text(encoding="utf-8")
    splitter = MarkdownHeaderTextSplitter(headers_to_split_on=[("##", "section")])
    documents: list[Document] = []

    for section_index, chunk in enumerate(splitter.split_text(markdown_text)):
        section_title = chunk.metadata.get("section", "Panduan Umum")
        documents.append(
            Document(
                page_content=f"{section_title}\n{chunk.page_content}",
                metadata={
                    "chunk_id": f"guide:{section_index}",
                    "doc_type": "guide",
                    "section": section_title,
                    "source": "panduan-cctv.md",
                },
            )
        )

    return documents


def load_all_documents(data_dir: Path):
    product_documents, valid_product_ids = load_product_documents(data_dir / "produk-katalog.csv")

    all_documents = [
        *product_documents,
        *load_showroom_map_documents(data_dir / "peta-etalase.csv"),
        *load_microsd_documents(data_dir / "estimasi-microsd.csv"),
        *load_lens_documents(data_dir / "panduan-lensa.csv"),
        *load_guide_documents(data_dir / "panduan-cctv.md"),
    ]
    return all_documents, valid_product_ids
