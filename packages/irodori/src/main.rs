mod catalog;
mod coverage;
mod layout;
mod model;
mod parse;
mod reference;
mod site;

use anyhow::Context;
use clap::{Parser, Subcommand};
use std::path::PathBuf;

#[derive(Parser)]
#[command(about = "Scrape and parse the Irodori textbooks")]
struct Cli {
    #[command(subcommand)]
    cmd: Cmd,
}

/// Which book to work on, and where its lessons live.
#[derive(clap::Args)]
struct BookArgs {
    #[arg(long, value_enum, default_value_t = site::Book::Elementary01)]
    book: site::Book,
    /// Defaults to `data/<book>`.
    #[arg(long)]
    out: Option<PathBuf>,
}

impl BookArgs {
    fn out(&self) -> PathBuf {
        self.out.clone().unwrap_or_else(|| PathBuf::from("data").join(self.book.id()))
    }

    fn pdf(&self, number: u32) -> PathBuf {
        self.out().join(format!("L{number:02}")).join(self.book.pdf_name(number))
    }
}

#[derive(Subcommand)]
enum Cmd {
    /// List the lessons on the download page.
    List {
        #[command(flatten)]
        book: BookArgs,
    },
    /// Download a lesson's PDF and audio, then write its lesson.json.
    Lesson {
        number: u32,
        #[command(flatten)]
        book: BookArgs,
    },
    /// Write an interactive index.html next to a lesson's lesson.json.
    Html {
        number: u32,
        #[command(flatten)]
        book: BookArgs,
    },
    /// List PDF lines whose text is missing from lesson.json, to find what the parser drops.
    Coverage {
        number: u32,
        #[command(flatten)]
        book: BookArgs,
    },
    /// Write index.json, the catalog of every parsed lesson grouped into chapters.
    Index {
        #[command(flatten)]
        book: BookArgs,
    },
    /// Print the layout lines of a PDF, with furigana as {reading|base}.
    Dump { pdf: PathBuf },
    /// Print the tables pdf_oxide detects on a page (1-based).
    Tables { pdf: PathBuf, page: usize },
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    match Cli::parse().cmd {
        Cmd::List { book } => {
            for l in site::Site::new()?.lessons(book.book).await? {
                println!("{:>2}  {} / {}  {}", l.number, l.topic, l.title, l.pdf_url);
            }
        }
        Cmd::Lesson { number, book } => {
            let site = site::Site::new()?;
            let meta = site
                .lessons(book.book)
                .await?
                .into_iter()
                .find(|l| l.number == number)
                .with_context(|| format!("lesson {number} not on the index page"))?;
            let dir = book.out().join(format!("L{number:02}"));

            let pdf = book.pdf(number);
            site.fetch(&meta.pdf_url, &pdf).await?;

            let audio = site.audio(&meta).await?;
            for a in &audio {
                let dest = dir.join("audio").join(&a.file);
                if site.fetch(&a.url.parse()?, &dest).await? {
                    println!("downloaded {}", a.file);
                }
            }

            let pages = layout::read_pages(pdf.to_str().context("path")?)?;
            let images = layout::extract_images(pdf.to_str().context("path")?, &dir.join("images"))?;
            let lesson = parse::parse(number, &meta.topic, &meta.title, audio, images, &pages);
            let json = dir.join("lesson.json");
            std::fs::write(&json, serde_json::to_string_pretty(&lesson)?)?;
            println!("wrote {}", json.display());
        }
        Cmd::Coverage { number, book } => {
            let dir = book.out().join(format!("L{number:02}"));
            let json: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(dir.join("lesson.json"))?)?;
            let pdf = book.pdf(number);
            coverage::report(&json, &layout::read_pages(pdf.to_str().context("path")?)?);
        }
        Cmd::Index { book } => {
            let out = book.out();
            let n = catalog::write(&out, book.book)?;
            println!("wrote {} ({n} lessons)", out.join("index.json").display());
        }
        Cmd::Html { number, book } => {
            let dir = book.out().join(format!("L{number:02}"));
            let json = std::fs::read_to_string(dir.join("lesson.json")).with_context(|| format!("run `irodori lesson {number} --book {}` first", book.book.id()))?;
            // `</script>` inside the data would end the tag early.
            let page = include_str!("../viewer.html").replace("/*DATA*/", &json.replace("</", "<\\/"));
            std::fs::write(dir.join("index.html"), page)?;
            println!("wrote {}", dir.join("index.html").display());
        }
        Cmd::Tables { pdf, page } => {
            let doc = pdf_oxide::PdfDocument::open(&pdf)?;
            for (n, t) in doc.extract_tables(page - 1)?.iter().enumerate() {
                println!("table {n}: {} cols, bbox {:?}", t.col_count, t.bbox);
                for r in &t.rows {
                    let cells: Vec<String> = r.cells.iter().map(|c| format!("{}x{}:{:?}", c.rowspan, c.colspan, c.text)).collect();
                    println!("  {}", cells.join(" | "));
                }
            }
        }
        Cmd::Dump { pdf } => {
            for page in layout::read_pages(pdf.to_str().context("path")?)? {
                for l in page {
                    let mut t = String::new();
                    for (i, c) in l.text.chars().enumerate() {
                        for r in l.ruby.iter().filter(|r| r.start == i) {
                            t.push('{');
                            t.push_str(&r.reading);
                            t.push('|');
                        }
                        t.push(c);
                        if l.ruby.iter().any(|r| r.end == i + 1) {
                            t.push('}');
                        }
                    }
                    println!("p{} y={:.0} x={:.0} s={:.1} {}", l.page, l.y, l.x, l.size, t);
                }
            }
        }
    }
    Ok(())
}
