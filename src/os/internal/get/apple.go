package get

import (
	"bufio"
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"hash"
	"io"
	"math/big"
	"net/http"
	"net/url"
	"path"
	"slices"
	"strings"

	"any.network/anyos/internal/catalog"
)

// macOS comes from the server that Macs themselves ask when they start in
// Internet Recovery. It gives Apple's own installer, untouched, and a signed
// list of what every piece of it must be. How to ask is from OpenCore's
// macrecovery (BSD license).

var recovery = "http://osrecovery.apple.com" // it answers only without https; the signature is what counts

// Apple's public key for these lists.
var appleKey = "C3E748CAD9CD384329E10E25A91E43E1A762FF529ADE578C935BDDF9B13F2179D4855E6FC89E9E29CA12517D17DFA1EDCE0BEBF0EA7B461FFE61D94E2BDF72C196F89ACD3536B644064014DAE25A15DB6BB0852ECBD120916318D1CCDEA3C84C92ED743FC176D0BACA920D3FCF3158AFF731F88CE0623182A8ED67E650515F75745909F07D415F55FC15A35654D118C55A462D37A3ACDA08612F3F3F6571761EFCCBCC299AEE99B3A4FD6212CCFFF5EF37A2C334E871191F7E1C31960E010A54E86FA3F62E6D6905E1CD57732410A3EB0C6B4DEFDABE9F59BF1618758C751CD56CEF851D1C0EAA1C558E37AC108DA9089863D20E2E7E4BF475EC66FE6B3EFDCF"

func number(n int) string {
	b := make([]byte, n/2)
	_, _ = rand.Read(b)
	return strings.ToUpper(hex.EncodeToString(b))
}

func asMac(cookie string) http.Header {
	h := http.Header{"User-Agent": {"InternetRecovery/1.0"}}
	if cookie != "" {
		h.Set("Cookie", cookie)
	}
	return h
}

func apple(ctx context.Context, src catalog.Source) (f File, err error) {
	res, err := open(ctx, recovery+"/", asMac(""), 0)
	if err != nil {
		return f, err
	}
	res.Body.Close()
	session := ""
	for _, c := range res.Cookies() {
		if c.Name == "session" {
			session = "session=" + c.Value
		}
	}
	ask := strings.Join([]string{"cid=" + number(16), "sn=" + src.Serial, "bid=" + src.Board, "k=" + number(64), "fg=" + number(64), "os=" + src.OS}, "\n")
	req, err := http.NewRequestWithContext(ctx, "POST", recovery+"/InstallationPayload/RecoveryImage", strings.NewReader(ask))
	if err != nil {
		return f, err
	}
	req.Header = asMac(session)
	req.Header.Set("Content-Type", "text/plain")
	if res, err = http.DefaultClient.Do(req); err != nil {
		return f, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return f, fmt.Errorf("Apple's server answered %s", res.Status)
	}
	told := map[string]string{}
	for s := bufio.NewScanner(io.LimitReader(res.Body, 1<<16)); s.Scan(); {
		if k, v, ok := strings.Cut(s.Text(), ": "); ok {
			told[k] = strings.TrimSpace(v)
		}
	}
	image, err := url.Parse(told["AU"])
	if err != nil || image.Path == "" || told["CU"] == "" {
		return f, errors.New("Apple's server gave no macOS")
	}
	if res, err = open(ctx, told["CU"], asMac("AssetToken="+told["CT"]), 0); err != nil {
		return f, err
	}
	defer res.Body.Close()
	list, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return f, err
	}
	c, err := signed(list)
	if err != nil {
		return f, err
	}
	// Each macOS has a file of the same name, so its number goes in front.
	name := told["AP"] + "-" + path.Base(image.Path)
	if strings.ContainsAny(name, `/\:`) {
		return f, errors.New("Apple's server gave a name that can't be used")
	}
	return File{Name: name, URL: told["AU"], header: asMac("AssetToken=" + told["AT"]), check: c}, nil
}

type piece struct {
	size uint32
	sum  [32]byte
}

// pieces checks a file against a list of the sizes and checksums of its pieces.
type pieces struct {
	list []piece
	at   int
	have uint32
	sum  hash.Hash
	bad  bool
}

func (p *pieces) Reset() { p.at, p.have, p.bad, p.sum = 0, 0, false, sha256.New() }

func (p *pieces) Write(b []byte) (int, error) {
	n := len(b)
	for len(b) > 0 && !p.bad {
		if p.at == len(p.list) {
			p.bad = true
			break
		}
		now := p.list[p.at]
		take := min(len(b), int(now.size-p.have))
		p.sum.Write(b[:take])
		b, p.have = b[take:], p.have+uint32(take)
		if p.have == now.size {
			p.bad = !bytes.Equal(p.sum.Sum(nil), now.sum[:])
			p.at, p.have = p.at+1, 0
			p.sum.Reset()
		}
	}
	return n, nil
}

func (p *pieces) Whole() bool { return !p.bad && p.at == len(p.list) }

// signed reads Apple's list of pieces, and refuses one that Apple didn't sign.
func signed(b []byte) (*pieces, error) {
	broken := errors.New("Apple's list of what the file must be is broken")
	var h struct {
		Magic                      [4]byte
		Size                       uint32
		Version, Method, Signature uint8
		_                          uint8
		Count, From, SignatureAt   uint64
	}
	r := bytes.NewReader(b)
	if binary.Read(r, binary.LittleEndian, &h) != nil || string(h.Magic[:]) != "CNKL" || h.Size != 36 || h.Version != 1 || h.Method != 1 ||
		h.Signature != 1 || h.Count == 0 || h.Count > 1<<16 || h.From != 36 || h.SignatureAt != 36+36*h.Count || uint64(len(b)) != h.SignatureAt+256 {
		return nil, broken
	}
	key := &rsa.PublicKey{E: 65537}
	key.N, _ = new(big.Int).SetString(appleKey, 16)
	sum, signature := sha256.Sum256(b[:h.SignatureAt]), slices.Clone(b[h.SignatureAt:])
	slices.Reverse(signature) // Apple writes it smallest part first
	if rsa.VerifyPKCS1v15(key, crypto.SHA256, sum[:], signature) != nil {
		return nil, errors.New("Apple's signature on the file doesn't fit, so it was not used")
	}
	p := &pieces{list: make([]piece, h.Count)}
	for i := range p.list {
		at := b[36+36*i:]
		p.list[i].size = binary.LittleEndian.Uint32(at)
		copy(p.list[i].sum[:], at[4:36])
		if p.list[i].size == 0 {
			return nil, broken
		}
	}
	p.Reset()
	return p, nil
}
