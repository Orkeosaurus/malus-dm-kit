"""dm-kit/foundry/fetch-ship-maps.py: what it keeps of a download, and what it refuses. No network."""
import contextlib, importlib.util, io, os, struct, tempfile, unittest, zipfile, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ship_maps", os.path.join(HERE, "..", "foundry", "fetch-ship-maps.py"))
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)


def png(w, h):
    part = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0)) + part(b"IDAT", zlib.compress(b"\0" * (w + 1) * h)) + part(b"IEND", b"")


JPG = b"\xff\xd8\xff\xe0\x00\x10JFIF\0\x01\x01\0\0\x01\0\x01\0\0" + b"\xff\xc0\x00\x11\x08" + struct.pack(">HH", 3700, 2600) + b"\x03" + b"\0" * 9 + b"\xff\xd9"
WEBP = b"RIFF\0\0\0\0WEBPVP8X\x0a\0\0\0\0\0\0\0" + (5799).to_bytes(3, "little") + (3799).to_bytes(3, "little") + b"\0" * 8


def zipped(**files):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for name, data in files.items():
            z.writestr(name, data)
    return b.getvalue()


class ShipMaps(unittest.TestCase):
    def run_it(self, answers, out, *argv):
        def fetch(url):
            a = answers[[k for k, v in S.SHIPS.items() if v == url][0]]
            if isinstance(a, Exception):
                raise a
            return a
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            code = S.main(list(argv), fetch=fetch, out=out)
        return code, said.getvalue()

    def test_sizes_are_read_from_the_head(self):
        self.assertEqual([S.size(png(26, 37)), S.size(JPG), S.size(WEBP), S.size(b"nothing")], [(26, 37), (2600, 3700), (5800, 3800), None])

    def test_a_zip_gives_only_its_pictures_under_plain_names(self):
        z = zipped(**{"../../Galley [26x37]/Day.jpg": JPG, "x\\Day.jpg": JPG, "readme.txt": b"hello", "evil.png": b"MZ not a picture", "__MACOSX/Day.jpg": JPG})
        self.assertEqual([n for n, _ in S.pictures("galley", z)], ["galley-day.jpg", "galley-day-2.jpg"])

    def test_a_page_is_told_and_nothing_of_it_kept_the_others_go_on(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "ships")
            code, said = self.run_it({"galleon": png(4, 3), "galley": b"<!DOCTYPE html><title>Log in", "longship": OSError("HTTP Error 403: Forbidden"), "tartane": JPG}, out)
            self.assertEqual((code, sorted(os.listdir(out))), (1, ["galleon.png", "tartane.jpg"]))
            self.assertIn("FAILED galley: a web page", said)
            self.assertIn("FAILED longship: HTTP Error 403", said)
            self.assertIn("kept: tartane.jpg  2600 x 3700", said)
            self.assertIn("done: 2 kept, 0 there already, 2 failed", said)

    def test_what_is_there_stays_and_a_dry_run_keeps_nothing(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "galleon.png"), "wb") as f:
                f.write(b"mine")
            code, said = self.run_it({"galleon": png(4, 3)}, d, "--only", "galleon")
            with open(os.path.join(d, "galleon.png"), "rb") as f:
                self.assertEqual((code, f.read()), (0, b"mine"))
            self.assertIn("there already: galleon.png", said)
            code, said = self.run_it({"tartane": JPG}, d, "--only", "tartane", "--dry-run")
            self.assertEqual((code, os.listdir(d)), (0, ["galleon.png"]))
            self.assertIn("would keep: tartane.jpg", said)


if __name__ == "__main__":
    unittest.main()
