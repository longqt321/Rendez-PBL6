








package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode"
)



const (

	catCafe             = "cafe"
	catQuanAn           = "quan-an"
	catQuanNhau         = "quan-nhau"
	catAnVat            = "an-vat"
	catVietNam          = "viet-nam"
	catBanhMi           = "banh-mi"
	catPho              = "pho"
	catBun              = "bun"
	catCom              = "com"
	catComGa            = "com-ga"
	catMiQuang          = "mi-quang"
	catBanh             = "banh"
	catBanhXeo          = "banh-xeo"
	catBanhBeo          = "banh-beo"
	catBanhKhoai        = "banh-khoai"
	catBanhCanh         = "banh-canh"
	catBanhNgot         = "banh-ngot"
	catBanhTrangThitHeo = "banh-trang-thit-heo"
	catBunChaCa         = "bun-cha-ca"
	catBunMam           = "bun-mam"
	catBunMamNem        = "bun-mam-nem"
	catCaoLau           = "cao-lau"
	catChao             = "chao"
	catChe              = "che"
	catKemBo            = "kem-bo"
	catLau              = "lau"
	catNuong            = "nuong"
	catNemLui           = "nem-lui"
	catGoiCa            = "goi-ca"
	catHaiSan           = "hai-san"
	catHuTieu           = "hu-tieu"
	catSinhTo           = "sinh-to"
	catTraSua           = "tra-sua"
	catXoi              = "xoi"
	catNhat             = "nhat"
	catHan              = "han"
	catThai             = "thai"
	catTrung            = "trung"
	catAnDo             = "an-do"
	catY                = "y"
	catChay             = "chay"
	catSieuThi          = "sieu-thi"
	catCuaHangTienLoi   = "cua-hang-tien-loi"
	catCuaHangThucPham  = "cua-hang-thuc-pham"
	catCuaHangRuou      = "cua-hang-ruou"
	catTapHoa           = "tap-hoa"
	catCho              = "cho"
	catMall             = "mall"
	catFarm             = "farm"
	catKaraoke          = "karaoke"
	catMusicBox         = "music-box"
	catCinema           = "cinema"
	catBida             = "bida"
	catBowling          = "bowling"
	catArcade           = "arcade"
	catWaterPark        = "water-park"
	catSpa              = "spa"
	catMassage          = "massage"
	catKhac             = "khac"


	distHaiChau    = "Hải Châu"
	distThanhKhe   = "Thanh Khê"
	distSonTra     = "Sơn Trà"
	distNguHanhSon = "Ngũ Hành Sơn"
	distLienChieu  = "Liên Chiểu"
	distCamLe      = "Cẩm Lệ"


	bucket0To19   = "0-19"
	bucket20To39  = "20-39"
	bucket40To59  = "40-59"
	bucket60To79  = "60-79"
	bucket80To100 = "80-100"


	valYes  = "yes"
	valOnly = "only"
	valWlan = "wlan"
	valOsm  = "osm"


	tagCuisine         = "cuisine"
	tagOpeningHours    = "opening_hours"
	tagPhone           = "phone"
	tagContactPhone    = "contact:phone"
	tagWebsite         = "website"
	tagContactWebsite  = "contact:website"
	tagDietVegetarian  = "diet:vegetarian"
	tagOutdoorSeating  = "outdoor_seating"
	tagTakeaway        = "takeaway"
	tagInternetAccess  = "internet_access"
	tagAmenity         = "amenity"
	tagShop            = "shop"
	tagLeisure         = "leisure"
	tagSport           = "sport"
	tagAddrDistrict    = "addr:district"
	tagAddrStreet      = "addr:street"
	tagAddrHousenumber = "addr:housenumber"


	termJapanese = "japanese"
	termKorean   = "korean"
	termChinese  = "chinese"
	termIndian   = "indian"
	termSushi    = "sushi"
	termRamen    = "ramen"
	termPizza    = "pizza"
	termBurger   = "burger"
	termCoffee   = "coffee"
	termBakery   = "bakery"
	termSeafood  = "seafood"
	labelChay    = "Chay"
)



type rawElement struct {
	Type      string   `json:"type"`
	ID        int64    `json:"id"`
	Lat       *float64 `json:"lat"`
	Lon       *float64 `json:"lon"`
	Timestamp string   `json:"timestamp"`
	Version   int      `json:"version"`
	Center    *struct {
		Lat float64 `json:"lat"`
		Lon float64 `json:"lon"`
	} `json:"center"`
	Tags map[string]string `json:"tags"`
}

type rawFile struct {
	Elements []rawElement `json:"elements"`
}



type outPlace struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Category     string   `json:"category"`
	District     *string  `json:"district"`
	Address      *string  `json:"address"`
	Lat          *float64 `json:"lat"`
	Lng          *float64 `json:"lng"`
	Phone        *string  `json:"phone"`
	OpeningHours *string  `json:"openingHours"`
	Description  *string  `json:"description"`
	Sources      []string `json:"sources"`
	GeoSource    *string  `json:"geoSource"`
	GeoPrecision *string  `json:"geoPrecision"`
	OsmID        *string  `json:"osmId"`
	Image        *string  `json:"image"`
	ImageKind    *string  `json:"imageKind"`
	ImageNote    *string  `json:"imageNote"`
	Images       []string `json:"images"`
	VenuePageURL *string  `json:"venuePageUrl"`
	Verified     bool     `json:"verified"`
	CollectedAt  *string  `json:"collectedAt"`
	Tier         *string  `json:"tier"`
	Status       string   `json:"status"`


	Tags []string `json:"tags"`


	Quality int `json:"quality"`




	Vibes []string `json:"vibes"`



	DistrictApprox bool `json:"districtApprox,omitempty"`


	mHours, mPhone, mCuisine, mWebsite bool
}

type outDataset struct {
	Meta   map[string]any `json:"meta"`
	Places []outPlace     `json:"places"`
}



type funnel struct {
	Raw, T1, T2, T2b, T3, T4, T4b, T5, T6 int
}

type cand struct {
	e           rawElement
	name        string
	lat         float64
	lng         float64
	namePenalty int
}


var dropReasons = map[string]int{}






var dishLexicon = []struct {
	term string
	cat  string
}{

	{"nhat ban", catNhat}, {termJapanese, catNhat},
	{"sashimi", catNhat}, {"yakitori", catNhat}, {"izakaya", catNhat},
	{"onigiri", catNhat}, {"tempura", catNhat}, {termSushi, catNhat},
	{termRamen, catNhat}, {"udon", catNhat}, {"soba", catNhat},
	{"bento", catNhat}, {"matcha", catNhat},

	{"han quoc", catHan}, {termKorean, catHan}, {"korea", catHan},
	{"samgyeopsal", catHan}, {"bibimbap", catHan}, {"bulgogi", catHan},
	{"tteokbokki", catHan}, {"tokbokki", catHan}, {"kimchi", catHan},
	{"gogi", catHan}, {"soju", catHan},

	{"thai lan", catThai}, {"pad thai", catThai},
	{"tom yum", catThai}, {"tom yam", catThai}, {catThai, catThai},

	{"trung hoa", catTrung}, {"trung quoc", catTrung}, {termChinese, catTrung},
	{"xiao long bao", catTrung}, {"dim sum", catTrung}, {"dimsun", catTrung},
	{"dumpling", catTrung},

	{"an do", catAnDo}, {termIndian, catAnDo}, {"biryani", catAnDo},
	{"masala", catAnDo}, {"naan", catAnDo}, {"curry", catAnDo},

	{"spaghetti", catY}, {"pho mai", catY}, {termPizza, catY}, {"pasta", catY},
	{termBurger, catAnVat}, {"steak", catY},

	{"banh trang thit heo", catBanhTrangThitHeo},
	{"banh canh ca loc", catBanhCanh},
	{"bun mam nem", catBunMamNem},
	{"bun bo hue", catBun},
	{"banh bot loc", catBanh},
	{"mi quang", catMiQuang},
	{"cao lau", catMiQuang},
	{"bun cha ca", catBunChaCa},
	{"com ga", catComGa},
	{"banh xeo", catBanhXeo},
	{"banh beo", catBanhBeo},
	{"banh khoai", catBanhKhoai},
	{"banh canh", catBanhCanh},
	{"banh mi", catBanhMi},
	{"banh cuon", catBanh},
	{"banh uot", catBanh},
	{"banh ngot", catBanhNgot},
	{"goi cuon", catAnVat},
	{"cha gio", catAnVat},
	{"nem lui", catNemLui},
	{"nem nuong", catNemLui},
	{"kem bo", catKemBo},
	{"hu tieu", catHuTieu},
	{"sinh to", catSinhTo},
	{"tra sua", catTraSua},
	{"hai san", catHaiSan},
	{"do bien", catHaiSan},
	{"goi ca", catGoiCa},
	{"bun mam", catBunMam},
	{"bun bo", catBun},
	{"bun rieu", catBun},
	{"bun thit", catBun},
	{"quan nhau", catQuanNhau},




	{catBun, catBun}, {catPho, catPho}, {catChao, catChao}, {catLau, catLau},
	{catNuong, catNuong}, {"oc", catHaiSan}, {catCom, catCom}, {catChe, catChe},
	{"kem", catKemBo}, {"bia", catQuanNhau}, {catXoi, catCom},
	{"an vat", catAnVat}, {"ca phe", catCafe}, {catCafe, catCafe},
	{termCoffee, catCafe}, {catChay, catChay}, {"vegan", catChay},
	{catBanh, catBanh},
}



func init() {
	sort.SliceStable(dishLexicon, func(i, j int) bool {
		return len(dishLexicon[i].term) > len(dishLexicon[j].term)
	})
}

var cuisineMap = map[string]string{
	"vietnamese": catVietNam, "viet_nam": catVietNam,
	termJapanese: catNhat, termSushi: catNhat, termRamen: catNhat,
	"udon": catNhat, "soba": catNhat, "izakaya": catNhat, "tempura": catNhat,
	termKorean: catHan, "korean_bbq": catHan, "bibimbap": catHan, "kimchi": catHan,
	catThai: catThai, "thai_food": catThai, "vietnamese_street_food": catVietNam,
	termIndian: catAnDo, "curry": catAnDo, "biryani": catAnDo,


	termChinese: catTrung, "dim_sum": catTrung, "cantonese": catTrung,
	"sichuan": catTrung, "taiwanese": catTrung, "hotpot": catLau, "hot_pot": catLau,
	termSeafood: catHaiSan, "fish": catHaiSan,
	"italian": catY, termPizza: catY, "french": catY, "western": catY,
	"american": catY, "mexican": catY, "spanish": catY, "german": catY,
	"bbq": catNuong, "barbecue": catNuong, "grill": catNuong,
	"coffee_shop": catCafe, termCoffee: catCafe, catCafe: catCafe,
	"bubble_tea": catTraSua, "tea": catCafe,
	termBakery: catBanhMi, "cake": catBanhNgot,
	"ice_cream": catKemBo, "dessert": catKemBo,
	"fast_food": catAnVat, termBurger: catAnVat,
	"vegetarian": catChay, "vegan": catChay,
	"noodle": catBun, "breakfast": catQuanAn,
	"sandwich": catBanhMi, "juice": catSinhTo, "smoothie": catSinhTo,
}



var tagCuisineMap = map[string]string{
	"vietnamese": "Món Việt", "coffee_shop": "Cà phê", termSeafood: "Hải sản",
	termKorean: "Món Hàn", termJapanese: "Món Nhật", termIndian: "Món Ấn",
	termPizza: "Pizza", "pasta": "Pizza", "steak_house": "Bít tết",
	"regional": "Đặc sản địa phương", termBurger: "Burger", "asian": "Món Á",
	catThai: "Món Thái", "mexican": "Món Mexico", "american": "Món Mỹ",
	"chicken": "Gà rán", "noodle": "Mì/noodle", "vegetarian": labelChay,
	termChinese: "Món Trung",
}



func buildTags(tags map[string]string) []string {
	set := map[string]bool{}
	add := func(l string) {
		if l != "" && !set[l] {
			set[l] = true
		}
	}
	if c := tags[tagCuisine]; c != "" {
		for _, part := range strings.Split(c, ";") {
			add(tagCuisineMap[strings.ToLower(strings.TrimSpace(part))])
		}
	}
	switch tags[tagDietVegetarian] {
	case valYes, valOnly:
		add(labelChay)
	}
	if tags[tagOutdoorSeating] == valYes {
		add("Ngồi ngoài trời")
	}
	if tags[tagTakeaway] == valYes {
		add("Mang đi")
	}
	switch tags[tagInternetAccess] {
	case valYes, valWlan:
		add("Wifi")
	}
	out := make([]string, 0, len(set))
	for l := range set {
		out = append(out, l)
	}
	sort.Strings(out)
	if len(out) > 6 {
		out = out[:6]
	}
	return out
}







func isWorkingVibe(tags map[string]string, cat string) bool {
	if cat != catCafe {
		return false
	}
	ia := tags[tagInternetAccess]
	return ia == valYes || ia == valWlan
}

func isOutdoorVibe(tags map[string]string) bool {
	return tags[tagOutdoorSeating] == valYes
}

func isTakeawayVibe(tags map[string]string) bool {
	return tags[tagTakeaway] == valYes
}

func isNightlifeVibe(tags map[string]string, cat string) bool {
	if cat == catQuanNhau {
		return true
	}
	amenity := tags[tagAmenity]
	return amenity == "bar" || amenity == "pub"
}

func isEntertainmentVibe(cat string) bool {
	return cat == catKaraoke || cat == catCinema || cat == catArcade
}

func isVegetarianVibe(tags map[string]string) bool {
	dv := tags[tagDietVegetarian]
	return dv == valYes || dv == valOnly
}

func buildVibes(tags map[string]string, cat string) []string {
	out := make([]string, 0, 3)
	appendVibe := func(condition bool, v string) {
		if condition && len(out) < 3 {
			out = append(out, v)
		}
	}
	appendVibe(isWorkingVibe(tags, cat), "Làm việc")
	appendVibe(isOutdoorVibe(tags), "Ngoài trời")
	appendVibe(isTakeawayVibe(tags), "Mang đi")
	appendVibe(isNightlifeVibe(tags, cat), "Nhậu nhẹt")
	appendVibe(isEntertainmentVibe(cat), "Giải trí")
	appendVibe(isVegetarianVibe(tags), labelChay)
	return out
}











var districtCentroids = map[string][2]float64{
	distHaiChau:    {16.0678, 108.2208},
	distThanhKhe:   {16.0450, 108.2050},
	distSonTra:     {16.1000, 108.2500},
	distNguHanhSon: {16.0200, 108.2500},
	distLienChieu:  {16.0700, 108.1500},
	distCamLe:      {16.0100, 108.2000},
}

var (
	letterRe    = regexp.MustCompile(`\p{L}`)
	stripPrefix = []string{"quán ", "quan ", "cà phê ", "ca phe ", "cafe ", "tiệm ", "tiem ", "nhà hàng ", "nha hang "}
	reMenuList  = regexp.MustCompile(`(,\s*){2,}`)
)





var nonFoodMarkers = []string{
	"khach san", "hotel", "resort", "homestay", "nha nghi", "guesthouse",
	"thu cung", "pet shop", "nobipet", "thu y",
	"dien thoai", "thegioididong", "fpt shop", "vien thong",
	"tuong niem", "nghia trang", "bia da", "nha tho", "nghia dia",
	"ngan hang", "cay xang", "tram xang",


	"van phong", "cong ty", "showroom", "kho so", "kho hang", "trung tam bao hanh",

	"noi that", "thiet bi", "dien may", "luu niem", "souvenir",
	"san bong", "pickleball", "ho boi", "be boi", "boi loi", "the thao",
	"ban cung", "archery", "climbing", "paintball", "skatepark", "patin",
	"nha sach", "fahasa", "thu vien", "bao tang", "nghia trung",
	"rap chieu phim", "cgv", "lotte cinema", "galaxy cinema", "starlight cinema",
	"metiz", "tiniworld", "timezone", "baby farm", "escape room",
	"coworking", "laundry", "giat say",
}


var nearMarkers = []string{"gan", "near", "doi dien", "ke ben", "ben canh", "phia sau", "sau lung"}


var addrMarkers = []string{"doi dien", "gan", "kiet", "hem", "ngo", "nga ba", "nga tu", "ben canh", "phia sau"}






var vnGivenNames = map[string]bool{
	"an": true, "anh": true, "bach": true, "bang": true, "bao": true,
	"bich": true, "binh": true, "cam": true, "chau": true, "chi": true,
	"chien": true, "chinh": true, "cuong": true, "dao": true, "dat": true,
	"diem": true, "diep": true, "dinh": true, "doan": true, "duc": true,
	"duong": true, "duy": true, "dung": true, "giang": true, "ha": true,
	"hai": true, "hang": true, "hanh": true, "hao": true, "hieu": true,
	"hoa": true, "hoai": true, "hoan": true, "hong": true, "hue": true,
	"hung": true, "huong": true, "huyen": true, "huy": true, "khanh": true,
	"khoa": true, "kien": true, "kiet": true, "kim": true, "lan": true,
	"linh": true, "loan": true, "loc": true, "long": true, "luan": true,
	"ly": true, "mai": true, "man": true, "minh": true, "my": true,
	"nam": true, "nga": true, "ngan": true, "ngoc": true, "nguyet": true,
	"nhan": true, "nhi": true, "nhu": true, "nhung": true, "nu": true,
	"oanh": true, "phong": true, "phu": true, "phuc": true, "phuong": true,
	"quang": true, "que": true, "quoc": true, "quy": true, "quyen": true,
	"sang": true, "son": true, "suong": true, "tam": true, "tan": true,
	"thang": true, "thanh": true, "thao": true, "thi": true, "tho": true,
	"thong": true, "thu": true, "thuan": true, "thuy": true, "tien": true,
	"tin": true, "toan": true, "tram": true, "trang": true, "tri": true,
	"trinh": true, "truc": true, "truong": true, "tu": true, "tuan": true,
	"tung": true, "tuyet": true, "uyen": true, "van": true, "vi": true,
	"vinh": true, "vu": true, "vy": true, "xuan": true, "yen": true,
}


var dishWordSet = map[string]bool{
	catCom: true, catBun: true, catPho: true, catChao: true, catChe: true,
	catKemBo: true, "oc": true, catLau: true, catXoi: true, catBanh: true,
	"bia": true, catChay: true, catNuong: true, "goi": true, "mi": true,
	"hu": true, "tieu": true, "mam": true, "nem": true, "canh": true,
	"tra": true, "sua": true, "sinh": true, "to": true, "hai": true,
	"san": true, "do": true, "bien": true, "khoai": true, "beo": true,
	"xeo": true, "ngot": true, "cuon": true, "gio": true, "lui": true,
	"trang": true, "thit": true, "heo": true, "ga": true, "ca": true,
	"cha": true, termPizza: true, termBurger: true, termSushi: true, termRamen: true,
}



func haversine(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371000.0
	p1, p2 := lat1*math.Pi/180, lat2*math.Pi/180
	dp := (lat2 - lat1) * math.Pi / 180
	dl := (lon2 - lon1) * math.Pi / 180
	a := math.Sin(dp/2)*math.Sin(dp/2) + math.Cos(p1)*math.Cos(p2)*math.Sin(dl/2)*math.Sin(dl/2)
	return 2 * R * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}


func normalizeName(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = removeDiacritics(s)
	for _, p := range stripPrefix {
		if strings.HasPrefix(s, p) {
			s = strings.TrimPrefix(s, p)
			break
		}
	}
	s = strings.Join(strings.Fields(s), " ")
	return s
}


func isWordByte(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || (b >= '0' && b <= '9')
}






func containsWord(flat, term string) bool {
	if term == "" {
		return false
	}
	for idx := 0; idx <= len(flat)-len(term); {
		i := strings.Index(flat[idx:], term)
		if i < 0 {
			return false
		}
		start := idx + i
		end := start + len(term)
		okStart := start == 0 || !isWordByte(flat[start-1])
		okEnd := end == len(flat) || !isWordByte(flat[end])
		if okStart && okEnd {
			return true
		}
		idx = start + 1
	}
	return false
}

func removeDiacritics(s string) string {

	repl := strings.NewReplacer(
		"à", "a", "á", "a", "ả", "a", "ã", "a", "ạ", "a",
		"ă", "a", "ằ", "a", "ắ", "a", "ẳ", "a", "ẵ", "a", "ặ", "a",
		"â", "a", "ầ", "a", "ấ", "a", "ẩ", "a", "ẫ", "a", "ậ", "a",
		"đ", "d",
		"è", "e", "é", "e", "ẻ", "e", "ẽ", "e", "ẹ", "e",
		"ê", "e", "ề", "e", "ế", "e", "ể", "e", "ễ", "e", "ệ", "e",
		"ì", "i", "í", "i", "ỉ", "i", "ĩ", "i", "ị", "i",
		"ò", "o", "ó", "o", "ỏ", "o", "õ", "o", "ọ", "o",
		"ô", "o", "ồ", "o", "ố", "o", "ổ", "o", "ỗ", "o", "ộ", "o",
		"ơ", "o", "ờ", "o", "ớ", "o", "ở", "o", "ỡ", "o", "ợ", "o",
		"ù", "u", "ú", "u", "ủ", "u", "ũ", "u", "ụ", "u",
		"ư", "u", "ừ", "u", "ứ", "u", "ử", "u", "ữ", "u", "ự", "u",
		"ỳ", "y", "ý", "y", "ỷ", "y", "ỹ", "y", "ỵ", "y",
	)
	return repl.Replace(s)
}







var validCategories = map[string]bool{
	catCafe: true, catQuanAn: true, catQuanNhau: true, catAnVat: true,
	catVietNam: true, catBanhMi: true, catPho: true, catBun: true, catCom: true,
	catComGa: true, catMiQuang: true, catBanh: true, catBanhXeo: true,
	catBanhBeo: true, catBanhKhoai: true, catBanhCanh: true, catBanhNgot: true,
	catBanhTrangThitHeo: true, catBunChaCa: true, catBunMam: true,
	catBunMamNem: true, catCaoLau: true, catChao: true, catChe: true,
	catKemBo: true, catLau: true, catNuong: true, catNemLui: true,
	catGoiCa: true, catHaiSan: true, catHuTieu: true, catSinhTo: true,
	catTraSua: true, catXoi: true,
	catNhat: true, catHan: true, catThai: true, catTrung: true, catAnDo: true,
	catY: true, catChay: true,
	catSieuThi: true, catCuaHangTienLoi: true, catCuaHangThucPham: true,
	catCuaHangRuou: true, catTapHoa: true, catCho: true, catMall: true, catFarm: true,
	catKaraoke: true, catMusicBox: true, catCinema: true, catBida: true,
	catBowling: true, catArcade: true, catWaterPark: true, catSpa: true, catMassage: true,
	catKhac: true,
}



type nameVerdict struct {
	drop    bool
	penalty int
	reason  string
}



func longestAlphaRun(s string) int {
	best, cur := 0, 0
	for _, r := range s {
		if unicode.IsLetter(r) {
			cur++
			if cur > best {
				best = cur
			}
		} else {
			cur = 0
		}
	}
	return best
}




func isAddressOnly(name string) bool {
	flat := removeDiacritics(strings.ToLower(strings.TrimSpace(name)))
	if flat == "" || flat[0] < '0' || flat[0] > '9' {
		return false
	}
	rest := strings.TrimLeft(flat, "0123456789-/., ")
	if rest == "" {
		return true
	}
	for _, m := range addrMarkers {
		if containsWord(rest, m) {
			return true
		}
	}
	for _, e := range dishLexicon {
		if containsWord(rest, e.term) {
			return false
		}
	}
	return len(strings.Fields(rest)) <= 4
}



func isBareGivenName(name string) bool {
	flat := removeDiacritics(strings.ToLower(strings.TrimSpace(name)))
	if flat == "" || strings.Contains(flat, " ") {
		return false
	}
	return vnGivenNames[flat] && !dishWordSet[flat]
}



func allWordsAreGivenNames(flat string) bool {
	fs := strings.Fields(flat)
	if len(fs) == 0 || len(fs) > 3 {
		return false
	}
	for _, w := range fs {
		if !vnGivenNames[w] || dishWordSet[w] {
			return false
		}
	}
	return true
}



func isDishOnly(flat string) bool {
	for _, e := range dishLexicon {
		if flat == e.term {
			return true
		}
	}
	return false
}



func judgeName(name string) nameVerdict {
	flat := removeDiacritics(strings.ToLower(strings.TrimSpace(name)))
	for _, m := range nonFoodMarkers {
		if containsWord(flat, m) {
			return nameVerdict{drop: true, reason: "phi-am-thuc"}
		}
	}
	if isAddressOnly(name) {
		return nameVerdict{drop: true, reason: "dia-chi"}
	}
	if longestAlphaRun(name) < 2 {
		return nameVerdict{drop: true, reason: "ky-hieu"}
	}
	if isBareGivenName(name) {
		return nameVerdict{drop: true, reason: "ten-nguoi-tro"}
	}

	p := 0
	if hasNearMarker(flat) {
		p -= 10
	}
	if allWordsAreGivenNames(flat) {
		p -= 10
	}
	if isDishOnly(flat) {
		p -= 5
	}
	if reMenuList.MatchString(name) {
		p -= 10
	}
	return nameVerdict{penalty: p, reason: "mem"}
}





func looksFakePhone(p string) bool {
	d := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, p)
	if len(d) < 9 || len(d) > 12 {
		return true
	}
	allSame := true
	for i := 1; i < len(d); i++ {
		if d[i] != d[0] {
			allSame = false
			break
		}
	}
	if allSame {
		return true
	}
	for _, bad := range []string{"123456789", "0123456789", "0987654321", "111111111"} {
		if strings.HasPrefix(d, bad) {
			return true
		}
	}
	return false
}


func looksFakeWebsite(w string) bool {
	w = strings.TrimSpace(w)
	if w == "" || strings.ContainsAny(w, " \t") {
		return true
	}
	if !strings.Contains(w, ".") {
		return true
	}
	return len(w) < 5
}

func realPhone(tags map[string]string) string {
	p := tags[tagPhone]
	if p == "" {
		p = tags[tagContactPhone]
	}
	if p == "" || looksFakePhone(p) {
		return ""
	}
	return p
}

func realWebsite(tags map[string]string) string {
	w := tags[tagWebsite]
	if w == "" {
		w = tags[tagContactWebsite]
	}
	if w == "" || looksFakeWebsite(w) {
		return ""
	}
	return w
}










var dropCategories = map[string]bool{
	catCuaHangTienLoi:  true,
	catTapHoa:          true,
	catCuaHangThucPham: true,
	catCuaHangRuou:     true,
	catFarm:            true,
	catSieuThi:         true,
	catCho:             true,
	catMall:            true,
	catKaraoke:         true,
	catCinema:          true,
	catBida:            true,
	catBowling:         true,
	catArcade:          true,
	catWaterPark:       true,
	catSpa:             true,
	catMassage:         true,
}



var chainNames = []string{
	"highlands", "katinat", "phe la", "the coffee house", "trung nguyen",
	"passio", "cong ca phe", "starbucks", "phuc long", "milano",
	"cgv", "lotte cinema", "galaxy cinema", "beta cinemas",
}


func businessSignals(tags map[string]string, name string) int {
	n := 0
	if realPhone(tags) != "" {
		n++
	}
	if realWebsite(tags) != "" {
		n++
	}
	if tags[tagOpeningHours] != "" {
		n++
	}
	if tags["brand"] != "" || tags["brand:wikidata"] != "" {
		n++
	}
	flat := removeDiacritics(strings.ToLower(name))
	for _, b := range chainNames {
		if containsWord(flat, b) {
			n++
			break
		}
	}
	return n
}


func isNotable(tags map[string]string, name, cat string, minSignals int) (bool, string) {
	if dropCategories[cat] || cat == catKhac {
		return false, "loai-hinh-phi-fnb"
	}
	if businessSignals(tags, name) >= minSignals {
		return true, ""
	}
	return false, "thieu-tin-hieu"
}



func hasNearMarker(flat string) bool {
	for _, m := range nearMarkers {
		if containsWord(flat, m) {
			return true
		}
	}
	return false
}



func categoryFromPrimaryShop(shop string) string {
	switch shop {
	case "mall", "department_store":
		return catMall
	case catSieuThi:
		return catSieuThi
	case catCuaHangTienLoi:
		return catCuaHangTienLoi
	case "greengrocer", termSeafood, "butcher", "deli", "wholesale":
		return catCuaHangThucPham
	case "wine", "alcohol":

		return catCuaHangRuou
	case catMassage:

		return catMassage
	case termBakery:
		return catBanhMi
	case termCoffee:


		return catCafe
	case catFarm:
		return catFarm
	}
	return ""
}

func categoryFromPrimaryAmenity(amenity string) string {
	switch amenity {
	case "marketplace":

		return catCho
	case "karaoke_box":
		return catKaraoke
	case "music_venue":
		return catMusicBox
	case catCinema:
		return catCinema
	}
	return ""
}

func categoryFromPrimaryLeisure(leisure string) string {
	switch leisure {
	case "bowling_alley":
		return catBowling
	case "amusement_arcade", "escape_game", "adult_gaming_centre":
		return catArcade
	case "water_park":
		return catWaterPark
	}
	return ""
}

func categoryFromPrimaryTags(tags map[string]string) string {
	if cat := categoryFromPrimaryShop(tags[tagShop]); cat != "" {
		return cat
	}
	if cat := categoryFromPrimaryAmenity(tags[tagAmenity]); cat != "" {
		return cat
	}
	if tags[tagSport] == "billiards" {
		return catBida
	}
	if cat := categoryFromPrimaryLeisure(tags[tagLeisure]); cat != "" {
		return cat
	}
	return ""
}

var (
	mallWords        = []string{"trung tam thuong mai", "tttm", "vincom", "aeon mall", "parkson", "indochina riverside"}
	supermarketWords = []string{"sieu thi", "coopmart", "winmart", "lotte mart", "big c", "go!", "mm mega market", "satrafoods"}
	convenienceWords = []string{"circle k", "gs25", "family mart", "winmart+", "bach hoa xanh", "vinmart+", "mart"}
	musicBoxWords    = []string{"music box", "nhac song", "live music", "acoustic"}
	bidaWords        = []string{"bida", "bi a", "billiard"}
	cinemaWords      = []string{"cinema", "rap phim"}
)

func containsAnyWord(flat string, words []string) bool {
	for _, w := range words {
		if containsWord(flat, w) {
			return true
		}
	}
	return false
}

func categoryFromRetailName(flat string) string {


	if containsAnyWord(flat, mallWords) {
		return catMall
	}



	if containsAnyWord(flat, supermarketWords) {
		return catSieuThi
	}
	if containsAnyWord(flat, convenienceWords) {
		return catCuaHangTienLoi
	}
	if containsWord(flat, "tap hoa") {
		return catTapHoa
	}

	if strings.HasPrefix(flat, "cho ") {
		return catCho
	}
	if containsWord(flat, "mart") {
		return catSieuThi
	}
	return ""
}

func categoryFromEntertainmentName(flat string) string {
	if containsWord(flat, "quan nhau") {
		return catQuanNhau
	}
	if containsWord(flat, "karaoke") {
		return catKaraoke
	}

	if containsAnyWord(flat, musicBoxWords) {
		return catMusicBox
	}
	if containsAnyWord(flat, bidaWords) {
		return catBida
	}
	if containsAnyWord(flat, cinemaWords) {
		return catCinema
	}
	if containsWord(flat, "bowling") {
		return catBowling
	}
	if containsWord(flat, "arcade") {
		return catArcade
	}


	if containsWord(flat, "spa") {
		return catSpa
	}
	if containsWord(flat, "massage") {
		return catMassage
	}
	return ""
}

func categoryFromName(flat string) string {
	if containsWord(flat, "farm") || containsWord(flat, "nong trai") {
		return catFarm
	}
	if !hasNearMarker(flat) {
		if cat := categoryFromRetailName(flat); cat != "" {
			return cat
		}
	}
	if cat := categoryFromEntertainmentName(flat); cat != "" {
		return cat
	}



	for _, entry := range dishLexicon {
		if containsWord(flat, entry.term) {
			return entry.cat
		}
	}
	return ""
}

func categoryFromCuisine(cuisineTag string) string {
	if cuisineTag == "" {
		return ""
	}
	for _, part := range strings.Split(strings.ToLower(cuisineTag), ";") {
		part = strings.TrimSpace(part)
		if cat, ok := cuisineMap[part]; ok {
			return cat
		}
	}
	return ""
}

func categoryFromFallbackAmenity(amenity string) string {
	switch amenity {
	case catCafe:
		return catCafe
	case "restaurant", "food_court", "canteen":
		return catQuanAn
	case "fast_food":
		return catAnVat
	case "bar", "pub", "biergarten", "nightclub":
		return catQuanNhau
	case "ice_cream":
		return catKemBo
	case "karaoke_box":
		return catKaraoke
	case "music_venue":
		return catMusicBox
	case catCinema:
		return catCinema
	}
	return ""
}

func categoryFromFallbackTags(tags map[string]string) string {
	if cat := categoryFromFallbackAmenity(tags[tagAmenity]); cat != "" {
		return cat
	}

	switch tags[tagLeisure] {
	case "bowling_alley":
		return catBowling
	case "amusement_arcade", "escape_game", "adult_gaming_centre":
		return catArcade
	case "water_park":
		return catWaterPark
	}
	if tags[tagSport] == "billiards" {
		return catBida
	}

	switch tags[tagShop] {
	case termBakery:
		return catBanhMi
	case catSieuThi:
		return catSieuThi
	case catCuaHangTienLoi:
		return catCuaHangTienLoi
	case "greengrocer", termSeafood, "butcher", "deli", "wholesale":
		return catCuaHangThucPham
	case catFarm:
		return catFarm
	case "wine", "alcohol":
		return catCuaHangRuou
	}
	return ""
}










func assignCategory(tags map[string]string, name string) string {
	flat := removeDiacritics(strings.ToLower(strings.TrimSpace(name)))



	for _, m := range nonFoodMarkers {
		if containsWord(flat, m) {
			return catKhac
		}
	}


	if cat := categoryFromPrimaryTags(tags); cat != "" {
		return cat
	}


	if cat := categoryFromName(flat); cat != "" {
		return cat
	}


	if cat := categoryFromCuisine(tags[tagCuisine]); cat != "" {
		return cat
	}


	if cat := categoryFromFallbackTags(tags); cat != "" {
		return cat
	}

	return catKhac
}



var districtCanonical = map[string]bool{
	distHaiChau:    true,
	distThanhKhe:   true,
	distSonTra:     true,
	distNguHanhSon: true,
	distLienChieu:  true,
	distCamLe:      true,
}










func normalizeDistrict(s string) string {
	s = strings.TrimSpace(s)

	for _, p := range []string{"Quận ", "Huyện ", "quan ", "huyen "} {
		s = strings.TrimPrefix(s, p)
	}
	s = strings.TrimSpace(s)
	if districtCanonical[s] {
		return s
	}

	ascii := map[string]string{
		"Hai Chau":          distHaiChau,
		"Hai Chau District": distHaiChau,
		"Ngu Hanh Son":      distNguHanhSon,
		"Son Tra":           distSonTra,
		"Lien Chieu":        distLienChieu,
		"Cam Le":            distCamLe,

		"An Hai":    distSonTra,
		"Hoa Cuong": distHaiChau,
		"An Khe":    distThanhKhe,
		"Thanh Khe": distThanhKhe,
		"Hoa Khanh": distLienChieu,
		"Hai Van":   distLienChieu,
		"Hoa Xuan":  distCamLe,
	}
	if mapped, ok := ascii[s]; ok {
		return mapped
	}
	return ""
}











func nameQualityScore(name string) int {
	score := 0
	if hasDiacritics(name) {
		score += 20
	}
	words := len(strings.Fields(name))
	if words >= 2 {
		score += 10
	}
	if name != strings.ToUpper(name) {
		score += 5
	}
	runes := len([]rune(name))
	if runes >= 5 && runes <= 60 {
		score += 5
	}
	return score
}

func metadataQualityScore(t map[string]string) int {
	score := 0
	if t[tagOpeningHours] != "" {
		score += 10
	}
	if t[tagPhone] != "" || t[tagContactPhone] != "" {
		score += 8
	}
	if t[tagWebsite] != "" || t[tagContactWebsite] != "" {
		score += 6
	}
	if t[tagCuisine] != "" {
		score += 3
	}
	if t[tagAddrStreet] != "" {
		score += 3
	}
	return score
}

func livenessQualityScore(timestamp string, version int) int {
	score := 0
	if timestamp != "" {
		if ts, err := time.Parse(time.RFC3339, timestamp); err == nil {
			years := time.Since(ts).Hours() / 24 / 365
			switch {
			case years < 2:
				score += 20
			case years < 5:
				score += 10
			case years < 10:
				score += 5
			}
		}
	}
	if version >= 5 {
		score += 10
	} else if version >= 3 {
		score += 5
	}
	return score
}

func qualityScore(e rawElement, name string) int {
	return nameQualityScore(name) + metadataQualityScore(e.Tags) + livenessQualityScore(e.Timestamp, e.Version)
}


func hasDiacritics(s string) bool {
	for _, r := range s {
		if r > 127 {
			return true
		}
	}
	return false
}



func nearestDistrict(lat, lng float64) (string, float64) {
	best, bestD := "", math.MaxFloat64
	for name, c := range districtCentroids {
		d := haversine(lat, lng, c[0], c[1])
		if d < bestD {
			best, bestD = name, d
		}
	}
	return best, bestD
}





func strPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}


func chainKey(name string) string {
	k := normalizeName(name)


	if i := strings.Index(k, "-"); i > 0 {
		k = strings.TrimSpace(k[:i])
	}

	fs := strings.Fields(k)
	keep := make([]string, 0, len(fs))
	for _, w := range fs {
		if !isAllDigits(w) {
			keep = append(keep, w)
		}
	}
	return strings.Join(keep, " ")
}

func findBranchIndicesToDrop(groups map[string][]int, places []outPlace, maxBranches int) (map[int]bool, int) {
	drop := map[int]bool{}
	dropped := 0
	for _, idxs := range groups {
		if len(idxs) <= maxBranches {
			continue
		}
		sort.SliceStable(idxs, func(a, b int) bool {
			pa, pb := places[idxs[a]], places[idxs[b]]
			if pa.Quality != pb.Quality {
				return pa.Quality > pb.Quality
			}
			return pa.Name < pb.Name
		})
		for _, i := range idxs[maxBranches:] {
			drop[i] = true
			dropped++
		}
	}
	return drop, dropped
}








func capChainBranches(places []outPlace, maxBranches int) int {
	if maxBranches <= 0 {
		return 0
	}
	groups := map[string][]int{}
	for i, p := range places {
		k := chainKey(p.Name)


		if len(strings.Fields(k)) < 2 {
			continue
		}
		groups[k] = append(groups[k], i)
	}
	drop, dropped := findBranchIndicesToDrop(groups, places, maxBranches)
	if dropped == 0 {
		return 0
	}
	kept := make([]outPlace, 0, len(places)-dropped)
	for i, p := range places {
		if !drop[i] {
			kept = append(kept, p)
		}
	}

	copy(places, kept)
	for i := len(kept); i < len(places); i++ {
		places[i] = outPlace{}
	}
	return dropped
}

func isAllDigits(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}



func loadRawElements(rawDir string) (map[string]rawElement, error) {
	files, err := filepath.Glob(filepath.Join(rawDir, "osm-*.json"))
	if err != nil || len(files) == 0 {
		return nil, fmt.Errorf("không tìm thấy file raw trong %s", rawDir)
	}
	sort.Strings(files)


	seen := map[string]rawElement{}
	for _, f := range files {
		b, err := os.ReadFile(f)
		if err != nil {
			fmt.Fprintf(os.Stderr, "[build] bỏ qua %s: %v\n", f, err)
			continue
		}
		var rf rawFile
		if err := json.Unmarshal(b, &rf); err != nil {
			fmt.Fprintf(os.Stderr, "[build] %s JSON lỗi: %v\n", f, err)
			continue
		}
		for _, e := range rf.Elements {
			seen[fmt.Sprintf("%s/%d", e.Type, e.ID)] = e
		}
		fmt.Printf("[build] %s: %d element\n", filepath.Base(f), len(rf.Elements))
	}
	return seen, nil
}

func filterT1(seen map[string]rawElement) []cand {
	var afterT1 []cand
	for _, e := range seen {
		name := strings.TrimSpace(e.Tags["name"])
		if name == "" {
			continue
		}
		var lat, lng float64
		if e.Lat != nil && e.Lon != nil {
			lat, lng = *e.Lat, *e.Lon
		} else if e.Center != nil {
			lat, lng = e.Center.Lat, e.Center.Lon
		} else {
			continue
		}
		afterT1 = append(afterT1, cand{e: e, name: name, lat: lat, lng: lng})
	}
	return afterT1
}

func filterT2(afterT1 []cand) []cand {
	var afterT2 []cand
	for _, c := range afterT1 {
		if !letterRe.MatchString(c.name) {
			continue
		}
		afterT2 = append(afterT2, c)
	}
	return afterT2
}

func filterT2b(afterT2 []cand, reasons map[string]int) []cand {
	var afterT2b []cand
	for _, c := range afterT2 {
		v := judgeName(c.name)
		if v.drop {
			reasons["T2b/"+v.reason]++
			continue
		}
		c.namePenalty = v.penalty
		afterT2b = append(afterT2b, c)
	}
	return afterT2b
}

func filterT3(afterT2b []cand) ([]cand, int) {
	var afterT3 []cand
	byKey := map[string][]int{}
	merged := 0
	for _, c := range afterT2b {
		key := normalizeName(c.name)
		dup := false
		for _, idx := range byKey[key] {
			if haversine(c.lat, c.lng, afterT3[idx].lat, afterT3[idx].lng) < 50 {
				dup = true

				if len(c.e.Tags) > len(afterT3[idx].e.Tags) {
					afterT3[idx] = c
				}
				merged++
				break
			}
		}
		if !dup {
			byKey[key] = append(byKey[key], len(afterT3))
			afterT3 = append(afterT3, c)
		}
	}
	return afterT3, merged
}

func filterT4(afterT3 []cand) []cand {
	var afterT4 []cand
	for _, c := range afterT3 {
		if c.lat < 15.90 || c.lat > 16.30 || c.lng < 107.60 || c.lng > 108.45 {
			continue
		}
		afterT4 = append(afterT4, c)
	}
	return afterT4
}

func filterT4b(afterT4 []cand, minSignals int, reasons map[string]int) ([]cand, []string) {
	var afterT4b []cand
	cats := make([]string, 0, len(afterT4))
	for _, c := range afterT4 {
		cat := assignCategory(c.e.Tags, c.name)
		keep, reason := isNotable(c.e.Tags, c.name, cat, minSignals)
		if !keep {
			reasons["T4b/"+reason]++
			continue
		}
		afterT4b = append(afterT4b, c)
		cats = append(cats, cat)
	}
	return afterT4b, cats
}

func buildPlaceDistrict(e rawElement, lat, lng float64) (*string, string, bool) {
	if d := normalizeDistrict(e.Tags[tagAddrDistrict]); d != "" {
		return strPtr(d), "addr-tag", false
	}

	d, _ := nearestDistrict(lat, lng)
	return strPtr(d), "district-centroid", true
}

func buildOutPlaces(afterT4b []cand, cats []string) []outPlace {
	out := make([]outPlace, 0, len(afterT4b))
	for i, c := range afterT4b {
		cat := cats[i]

		if !validCategories[cat] {
			fmt.Fprintf(os.Stderr, "[build] LỖI: nhãn %q không nằm trong validCategories — sửa assignCategory hoặc bổ sung nhãn (L-019)\n", cat)
			os.Exit(1)
		}

		district, geoPrec, districtApprox := buildPlaceDistrict(c.e, c.lat, c.lng)
		addr := strings.TrimSpace(strings.Join([]string{
			c.e.Tags[tagAddrHousenumber], c.e.Tags[tagAddrStreet],
		}, " "))
		addr = strings.TrimSpace(addr)



		phone := realPhone(c.e.Tags)
		website := realWebsite(c.e.Tags)

		lat, lng := c.lat, c.lng
		src := valOsm
		osmID := fmt.Sprintf("osm:%s/%d", c.e.Type, c.e.ID)
		tier := valOsm
		status := "unknown"

		q := qualityScore(c.e, c.name) + c.namePenalty
		if q < 0 {
			q = 0
		}

		out = append(out, outPlace{
			ID:             fmt.Sprintf("osm-%s-%d", c.e.Type, c.e.ID),
			Name:           c.name,
			Category:       cat,
			District:       district,
			Address:        strPtr(addr),
			Lat:            &lat,
			Lng:            &lng,
			Phone:          strPtr(phone),
			OpeningHours:   strPtr(c.e.Tags[tagOpeningHours]),
			Description:    nil,
			Sources:        []string{src},
			GeoSource:      strPtr(valOsm),
			GeoPrecision:   strPtr(geoPrec),
			OsmID:          strPtr(osmID),
			Image:          nil,
			ImageKind:      nil,
			ImageNote:      nil,
			Images:         []string{},
			VenuePageURL:   strPtr(website),
			Verified:       false,
			CollectedAt:    nil,
			Tier:           &tier,
			Status:         status,
			Tags:           buildTags(c.e.Tags),
			Vibes:          buildVibes(c.e.Tags, cat),
			Quality:        q,
			DistrictApprox: districtApprox,
			mHours:         c.e.Tags[tagOpeningHours] != "",
			mPhone:         phone != "",
			mCuisine:       c.e.Tags[tagCuisine] != "",
			mWebsite:       website != "",
		})
	}
	return out
}

func normalizeCuratedPlace(p outPlace) (outPlace, bool) {
	tier := ""
	if p.Tier != nil {
		tier = *p.Tier
	}
	if tier != "curated" && tier != "curated-v2" {
		return outPlace{}, false
	}



	if p.Quality < 60 {
		p.Quality = 60
	}

	p.Vibes = []string{}



	curDistrict := ""
	if p.District != nil {
		curDistrict = normalizeDistrict(*p.District)
	}
	if curDistrict == "" && p.Lat != nil && p.Lng != nil {
		curDistrict, _ = nearestDistrict(*p.Lat, *p.Lng)
	}
	if curDistrict != "" {
		p.District = strPtr(curDistrict)
	}
	p.mHours = p.OpeningHours != nil && *p.OpeningHours != ""
	p.mPhone = p.Phone != nil && *p.Phone != ""
	p.mCuisine = false
	p.mWebsite = p.VenuePageURL != nil && *p.VenuePageURL != ""
	return p, true
}

func loadCuratedPlaces(origPath string) []outPlace {
	var curated []outPlace
	b, err := os.ReadFile(origPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "[build] CẢNH BÁO: không đọc được %s — corpus sẽ thiếu quán curated: %v\n", origPath, err)
		return nil
	}
	var orig struct {
		Places []outPlace `json:"places"`
	}
	if err := json.Unmarshal(b, &orig); err != nil {
		fmt.Fprintf(os.Stderr, "[build] dataset gốc JSON lỗi: %v\n", err)
		return nil
	}
	for _, p := range orig.Places {
		if cp, ok := normalizeCuratedPlace(p); ok {
			curated = append(curated, cp)
		}
	}
	fmt.Printf("[build] dataset gốc: giữ %d quán curated (bỏ %d POI OSM cũ)\n",
		len(curated), len(orig.Places)-len(curated))
	return curated
}

func isDuplicateWithCurated(p outPlace, curated []outPlace) bool {
	if p.Lat == nil || p.Lng == nil {
		return false
	}
	pNorm := normalizeName(p.Name)
	for _, c := range curated {
		if c.Lat == nil || c.Lng == nil {
			continue
		}
		if pNorm == normalizeName(c.Name) && haversine(*p.Lat, *p.Lng, *c.Lat, *c.Lng) < 50 {
			return true
		}
	}
	return false
}

func dedupWithCurated(out []outPlace, curated []outPlace) ([]outPlace, int) {
	kept := out[:0]
	dropped := 0
	for _, p := range out {
		if isDuplicateWithCurated(p, curated) {
			dropped++
			continue
		}
		kept = append(kept, p)
	}
	fmt.Printf("[build] dedup với curated: bỏ %d POI OSM trùng → còn %d\n", dropped, len(kept))
	return kept, dropped
}

func capCafeShare(out []outPlace, capCafe float64) ([]outPlace, int) {
	if capCafe <= 0 || capCafe >= 1 || len(out) == 0 {
		return out, 0
	}
	cafeIdx := []int{}
	for i, p := range out {
		if p.Category == catCafe {
			cafeIdx = append(cafeIdx, i)
		}
	}
	share := float64(len(cafeIdx)) / float64(len(out))
	if share <= capCafe {
		return out, 0
	}
	nonCafe := len(out) - len(cafeIdx)
	keep := int(capCafe * float64(nonCafe) / (1 - capCafe))
	if keep < 0 {
		keep = 0
	}
	if keep > len(cafeIdx) {
		keep = len(cafeIdx)
	}

	sort.SliceStable(cafeIdx, func(a, b int) bool {
		pa, pb := out[cafeIdx[a]], out[cafeIdx[b]]
		if pa.Quality != pb.Quality {
			return pa.Quality > pb.Quality
		}
		return pa.Name < pb.Name
	})
	drop := map[int]bool{}
	for _, i := range cafeIdx[keep:] {
		drop[i] = true
	}
	filtered := make([]outPlace, 0, len(out)-len(drop))
	for i, p := range out {
		if !drop[i] {
			filtered = append(filtered, p)
		}
	}
	cafeDropped := len(drop)
	finalShare := float64(keep) / float64(len(filtered))
	fmt.Printf("[build] CÂN BẰNG LỚP: cafe %.1f%% > %.0f%% → bỏ %d cafe ĐIỂM THẤP NHẤT, còn %.1f%%\n",
		share*100, capCafe*100, cafeDropped, finalShare*100)
	return filtered, cafeDropped
}

type corpusStats struct {
	catCount       map[string]int
	distCount      map[string]int
	tagCount       map[string]int
	vibeCount      map[string]int
	buckets        map[string]int
	approxDistrict int
	hasHours       int
	hasPhone       int
	hasCuisine     int
	hasWebsite     int
	tagsFilled     int
	vibesFilled    int
	withDia        int
	sumQ           int
	maxQ           int
	minQ           int
	entCount       int
	retailCount    int
	foodCount      int
}

func updateQualityStats(st *corpusStats, q int) {
	st.sumQ += q
	if q > st.maxQ {
		st.maxQ = q
	}
	if q < st.minQ {
		st.minQ = q
	}
	switch {
	case q < 20:
		st.buckets[bucket0To19]++
	case q < 40:
		st.buckets[bucket20To39]++
	case q < 60:
		st.buckets[bucket40To59]++
	case q < 80:
		st.buckets[bucket60To79]++
	default:
		st.buckets[bucket80To100]++
	}
}

func updateCorpusPlaceStats(st *corpusStats, p outPlace) {
	st.catCount[p.Category]++
	if len(p.Tags) > 0 {
		st.tagsFilled++
	}
	for _, t := range p.Tags {
		st.tagCount[t]++
	}
	if len(p.Vibes) > 0 {
		st.vibesFilled++
	}
	for _, v := range p.Vibes {
		st.vibeCount[v]++
	}
	if p.District != nil {
		st.distCount[*p.District]++
	}
	if p.DistrictApprox {
		st.approxDistrict++
	}
	if p.mHours {
		st.hasHours++
	}
	if p.mPhone {
		st.hasPhone++
	}
	if p.mCuisine {
		st.hasCuisine++
	}
	if p.mWebsite {
		st.hasWebsite++
	}

	updateQualityStats(st, p.Quality)
	if hasDiacritics(p.Name) {
		st.withDia++
	}
}

func calcGroupCounts(st *corpusStats, total int) {
	entertainment := map[string]bool{
		catKaraoke: true, catMusicBox: true, catCinema: true, catBida: true,
		catBowling: true, catArcade: true, catWaterPark: true, catSpa: true,
		catMassage: true,
	}
	retail := map[string]bool{
		catSieuThi: true, catCho: true, catMall: true,
	}
	for cat, n := range st.catCount {
		if entertainment[cat] {
			st.entCount += n
		}
		if retail[cat] {
			st.retailCount += n
		}
	}
	st.foodCount = total - st.entCount - st.retailCount
}

func calcCorpusStats(out []outPlace, total int) corpusStats {
	st := corpusStats{
		catCount:  map[string]int{},
		distCount: map[string]int{},
		tagCount:  map[string]int{},
		vibeCount: map[string]int{},
		buckets: map[string]int{
			bucket0To19: 0, bucket20To39: 0, bucket40To59: 0, bucket60To79: 0, bucket80To100: 0,
		},
		minQ: 100,
	}
	for _, p := range out {
		updateCorpusPlaceStats(&st, p)
	}
	calcGroupCounts(&st, total)
	return st
}

func printFunnelTable(fn funnel, curatedCount, droppedOsmWithCurated int, reasons map[string]int) {
	fmt.Println()
	fmt.Println("| Tầng | Vào | Ra | Loại | Tỉ lệ | Lý do |")
	fmt.Println("|------|-----|-----|------|-------|-------|")
	fmt.Printf("| RAW  |  -  | %d | - | - | Overpass (dedup theo OSM id) |\n", fn.Raw)
	fmt.Printf("| T1   | %d | %d | %d | %.1f%% | không có name hoặc toạ độ |\n",
		fn.Raw, fn.T1, fn.Raw-fn.T1, pct(fn.Raw-fn.T1, fn.Raw))
	fmt.Printf("| T2   | %d | %d | %d | %.1f%% | name không có chữ cái |\n",
		fn.T1, fn.T2, fn.T1-fn.T2, pct(fn.T1-fn.T2, fn.T1))
	fmt.Printf("| T2b  | %d | %d | %d | %.1f%% | tên không searchable (địa chỉ/ký hiệu/tên người/phi ẩm thực) |\n",
		fn.T2, fn.T2b, fn.T2-fn.T2b, pct(fn.T2-fn.T2b, fn.T2))
	fmt.Printf("| T3   | %d | %d | %d | %.1f%% | trùng tên + <50m |\n",
		fn.T2b, fn.T3, fn.T2b-fn.T3, pct(fn.T2b-fn.T3, fn.T2b))
	fmt.Printf("| T4   | %d | %d | %d | %.1f%% | ngoài bbox |\n",
		fn.T3, fn.T4, fn.T3-fn.T4, pct(fn.T3-fn.T4, fn.T3))
	fmt.Printf("| T4b  | %d | %d | %d | %.1f%% | không phải địa điểm nổi bật (tiện ích / thiếu tín hiệu) |\n",
		fn.T4, fn.T4b, fn.T4-fn.T4b, pct(fn.T4-fn.T4b, fn.T4))

	if fn.T5 >= fn.T4b {
		fmt.Printf("| T5   | %d | %d | +%d | - | gộp curated (+%d, trừ %d trùng với OSM) |\n",
			fn.T4b, fn.T5, fn.T5-fn.T4b, curatedCount, droppedOsmWithCurated)
	} else {
		fmt.Printf("| T5   | %d | %d | %d | %.1f%% | gộp curated + dedup với curated |\n",
			fn.T4b, fn.T5, fn.T4b-fn.T5, pct(fn.T4b-fn.T5, fn.T4b))
	}
	fmt.Printf("| T6   | %d | %d | %d | %.1f%% | giới hạn chuỗi + cap-cafe |\n",
		fn.T5, fn.T6, fn.T5-fn.T6, pct(fn.T5-fn.T6, fn.T5))
	fmt.Printf("| CUỐI | - | **%d** | - | - | corpus |\n", fn.T6)


	if len(reasons) > 0 {
		keys := make([]string, 0, len(reasons))
		for k := range reasons {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		fmt.Println("\n## Lý do loại (T2b + T4b)")
		for _, k := range keys {
			fmt.Printf("- %-28s %5d\n", k, reasons[k])
		}
	}
}

func printDistributions(st corpusStats, total int) {
	fmt.Println("\n## Phân bố quận")
	fmt.Printf("- (nguồn: %d từ addr:district thật, %d PHỎNG ĐOÁN theo centroid — districtApprox=true)\n",
		total-st.approxDistrict, st.approxDistrict)
	for _, kv := range topN(st.distCount, 20) {
		fmt.Printf("- %-15s %5d  %5.1f%%\n", kv.k, kv.v, pct(kv.v, total))
	}
	fmt.Println("\n## Phân bố category")
	for _, kv := range topN(st.catCount, 20) {
		fmt.Printf("- %-22s %5d  %5.1f%%\n", kv.k, kv.v, pct(kv.v, total))
	}

	fmt.Println("\n## Nhóm nội dung")
	fmt.Printf("- ẩm thực   %5d  %5.1f%%\n", st.foodCount, pct(st.foodCount, total))
	fmt.Printf("- mua sắm   %5d  %5.1f%%  (sieu-thi/cho/mall — chỉ địa điểm lớn)\n", st.retailCount, pct(st.retailCount, total))
	fmt.Printf("- giải trí  %5d  %5.1f%%  (karaoke/music-box/cinema/bida/bowling/arcade/water-park/spa/massage)\n",
		st.entCount, pct(st.entCount, total))
	fmt.Println("\n## Metadata coverage")
	fmt.Printf("- openingHours %d (%.1f%%)\n", st.hasHours, pct(st.hasHours, total))
	fmt.Printf("- phone        %d (%.1f%%)\n", st.hasPhone, pct(st.hasPhone, total))
	fmt.Printf("- cuisine      %d (%.1f%%)\n", st.hasCuisine, pct(st.hasCuisine, total))
	fmt.Printf("- website      %d (%.1f%%)\n", st.hasWebsite, pct(st.hasWebsite, total))


	fmt.Println("\n## Tags (từ OSM)")
	fmt.Printf("- place có tags %d/%d (%.1f%%)\n", st.tagsFilled, total, pct(st.tagsFilled, total))
	for _, kv := range topN(st.tagCount, 15) {
		fmt.Printf("- %-24s %5d\n", kv.k, kv.v)
	}


	fmt.Println("\n## Vibes (từ tín hiệu OSM)")
	fmt.Printf("- place có vibes %d/%d (%.1f%%)\n", st.vibesFilled, total, pct(st.vibesFilled, total))
	for _, kv := range topN(st.vibeCount, 10) {
		fmt.Printf("- %-24s %5d\n", kv.k, kv.v)
	}


	fmt.Println("\n## Điểm chất lượng (qualityScore 0–100)")
	for _, k := range []string{bucket0To19, bucket20To39, bucket40To59, bucket60To79, bucket80To100} {
		fmt.Printf("- %-7s %5d  %5.1f%%\n", k, st.buckets[k], pct(st.buckets[k], total))
	}
	if total > 0 {
		fmt.Printf("- trung bình %.1f · min %d · max %d\n", float64(st.sumQ)/float64(total), st.minQ, st.maxQ)
	}

	fmt.Println("\n## Tên có dấu tiếng Việt")
	fmt.Printf("- có dấu %d (%.1f%%) · không dấu %d (%.1f%%)\n",
		st.withDia, pct(st.withDia, total), total-st.withDia, pct(total-st.withDia, total))
}

func printWarnings(st corpusStats, fn funnel, capCafe float64, cafeDropped int) {
	fmt.Println("\n## Cảnh báo")
	warned := false
	warn := func(format string, a ...any) {
		fmt.Printf("⚠️  "+format+"\n", a...)
		warned = true
	}

	if fn.T6 == 0 {
		warn("CORPUS RỖNG: không còn bản ghi nào — kiểm tra thư mục raw và các tầng lọc")
	}



	withDistrict := 0
	for _, n := range st.distCount {
		withDistrict += n
	}
	if kv := topN(st.distCount, 1); len(kv) > 0 && withDistrict > 0 {
		if p := pct(kv[0].v, withDistrict); p > 40 {
			warn("LỆCH QUẬN: %s chiếm %.1f%% (>40%% của %d POI có quận) — fetch bổ sung vùng thiếu",
				kv[0].k, p, withDistrict)
		}
	}


	cafePct := pct(st.catCount[catCafe], fn.T6)
	if capCafe > 0 && capCafe < 1 {
		if cafePct > capCafe*100+0.5 {
			warn("CAP-CAFE KHÔNG ĐẠT: cafe %.1f%% > ngưỡng %.0f%% — kiểm tra bước downsample",
				cafePct, capCafe*100)
		}
	} else if cafePct > 50 {
		warn("LỆCH CATEGORY: cafe chiếm %.1f%% (>50%%, cap đang tắt)", cafePct)
	}


	if p := pct(st.catCount[catKhac], fn.T6); p > 20 {
		warn("NHIỄU CAO: khac chiếm %.1f%% (>20%%) — siết lexicon / assignCategory", p)
	}


	for cat, n := range st.catCount {
		if cat == catCafe {
			continue
		}
		if p := pct(n, fn.T6); p > 40 {
			warn("LỆCH CATEGORY: %s chiếm %.1f%% (>40%%)", cat, p)
		}
	}



	if fn.T6 < 600 {
		warn("QUY MÔ NHỎ: %d (<600) — cân nhắc giảm -min-signals xuống 1 hoặc fetch thêm vùng", fn.T6)
	}


	if p := pct(st.entCount, fn.T6); p > 30 {
		warn("GIẢI TRÍ CHIẾM %.1f%% (>30%%) — nên kiểm tra bộ lọc thuần F&B", p)
	}


	if fn.T4 > 0 {
		if p := pct(fn.T4-fn.T4b, fn.T4); p > 85 {
			warn("LỌC NỔI BẬT LOẠI %.1f%% (>85%%) — kiểm tra -min-signals, có thể đang bỏ oan quán thật", p)
		}
	}


	if p := pct(st.approxDistrict, fn.T6); p > 60 {
		warn("DISTRICT PHỎNG ĐOÁN %.1f%% (>60%%) — f_district trong ranker chỉ là tín hiệu yếu", p)
	}


	if cafeDropped > 0 {
		if p := pct(cafeDropped, cafeDropped+st.catCount[catCafe]); p > 30 {
			warn("CAP-CAFE CẮT %.1f%% số cafe — corpus bị bóp méo, cân nhắc bỏ cap hoặc fetch thêm loại khác", p)
		}
	}


	if p := pct(st.hasHours, fn.T6); p < 25 {
		warn("METADATA THẤP: openingHours %.1f%% (<25%%) — f_hours sẽ thiếu ở phần lớn POI", p)
	}
	if p := pct(st.hasPhone, fn.T6); p < 20 {
		warn("METADATA THẤP: phone %.1f%% (<20%%)", p)
	}

	if !warned {
		fmt.Println("✅ không có cảnh báo")
	}
}

func saveCorpusDataset(outPath string, out []outPlace, curatedCount, cafeDropped, chainDropped, minSignals, maxBranches, approxDistrict, tagsFilled, vibesFilled int, fn funnel, reasons map[string]int) error {
	ds := outDataset{
		Meta: map[string]any{
			"count":               len(out),
			"generated":           "build-corpus",
			"curated":             curatedCount,
			"osm":                 len(out) - curatedCount,
			"cafe_dropped_by_cap": cafeDropped,
			"tags_filled":         tagsFilled,
			"vibes_filled":        vibesFilled,
			"district_approx":     approxDistrict,
			"min_signals":         minSignals,
			"max_branch":          maxBranches,
			"chain_dropped":       chainDropped,
			"funnel": map[string]int{
				"raw": fn.Raw, "t1": fn.T1, "t2": fn.T2, "t2b": fn.T2b,
				"t3": fn.T3, "t4": fn.T4, "t4b": fn.T4b, "t5": fn.T5, "t6": fn.T6,
			},
			"drop_reasons": reasons,
			"note":         "Sinh tự động từ OSM + dataset gốc curated. district dùng addr-tag hoặc district-centroid (xấp xỉ) — bản ghi phỏng đoán có districtApprox=true.",
		},
		Places: out,
	}
	b, err := json.MarshalIndent(ds, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal lỗi: %w", err)
	}
	if err := os.WriteFile(outPath, b, 0o644); err != nil {
		return fmt.Errorf("ghi lỗi: %w", err)
	}
	fmt.Printf("\n[build] đã ghi %d place → %s (%.1f MB)\n", len(out), outPath, float64(len(b))/1e6)
	return nil
}



func main() {
	rawDir := flag.String("raw", "../../data/raw", "thư mục chứa osm-*.json (tính từ backend/scripts/build-corpus)")
	outPath := flag.String("out", "../../data/places.json", "file kết quả (seed.ts đọc data/places.json)")
	origPath := flag.String("original", "../../../data/cold-start-places.json", "dataset gốc 491 — giữ lại quán curated/curated-v2")
	capCafe := flag.Float64("cap-cafe", 0.35, "tỉ lệ cafe tối đa trong corpus (0 = không giới hạn). Downsample có seed cố định")
	minSignals := flag.Int("min-signals", 2, "số tín hiệu kinh doanh thật tối thiểu (phone/website/giờ mở/brand/chuỗi) để giữ quán ăn-cafe-giải trí")
	maxBranch := flag.Int("max-branch", 3, "số chi nhánh tối đa giữ lại cho mỗi thương hiệu (0 = không giới hạn)")
	flag.Parse()

	seen, err := loadRawElements(*rawDir)
	if err != nil {
		fmt.Fprintf(os.Stderr, "[build] %v\n", err)
		os.Exit(1)
	}

	var fn funnel
	fn.Raw = len(seen)
	fmt.Printf("[build] RAW (sau dedup theo OSM id): %d\n", fn.Raw)


	afterT1 := filterT1(seen)
	fn.T1 = len(afterT1)
	fmt.Printf("[build] T1 (có name + toạ độ): %d\n", fn.T1)


	afterT2 := filterT2(afterT1)
	fn.T2 = len(afterT2)
	fmt.Printf("[build] T2 (name có chữ cái): %d\n", fn.T2)




	afterT2b := filterT2b(afterT2, dropReasons)
	fn.T2b = len(afterT2b)
	fmt.Printf("[build] T2b (tên searchable): %d (loại %d)\n", fn.T2b, fn.T2-fn.T2b)


	afterT3, merged := filterT3(afterT2b)
	fn.T3 = len(afterT3)
	fmt.Printf("[build] T3 (dedup <50m, gộp %d): %d\n", merged, fn.T3)


	afterT4 := filterT4(afterT3)
	fn.T4 = len(afterT4)
	fmt.Printf("[build] T4 (trong bbox): %d\n", fn.T4)




	afterT4b, cats := filterT4b(afterT4, *minSignals, dropReasons)
	fn.T4b = len(afterT4b)
	fmt.Printf("[build] T4b (địa điểm nổi bật): %d (loại %d)\n", fn.T4b, fn.T4-fn.T4b)


	out := buildOutPlaces(afterT4b, cats)




	curated := loadCuratedPlaces(*origPath)



	out, droppedWithCurated := dedupWithCurated(out, curated)


	out = append(out, curated...)
	fn.T5 = len(out)




	chainDropped := capChainBranches(out, *maxBranch)
	if chainDropped > 0 {
		out = out[:len(out)-chainDropped]
		fmt.Printf("[build] GIỚI HẠN CHUỖI: bỏ %d chi nhánh trùng thương hiệu (giữ tối đa %d/thương hiệu)\n",
			chainDropped, *maxBranch)
	}









	var cafeDropped int
	out, cafeDropped = capCafeShare(out, *capCafe)
	fn.T6 = len(out)



	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Quality != out[j].Quality {
			return out[i].Quality > out[j].Quality
		}
		return out[i].Name < out[j].Name
	})


	stats := calcCorpusStats(out, fn.T6)


	printFunnelTable(fn, len(curated), droppedWithCurated, dropReasons)


	printDistributions(stats, fn.T6)





	printWarnings(stats, fn, *capCafe, cafeDropped)


	if err := saveCorpusDataset(*outPath, out, len(curated), cafeDropped, chainDropped, *minSignals, *maxBranch, stats.approxDistrict, stats.tagsFilled, stats.vibesFilled, fn, dropReasons); err != nil {
		fmt.Fprintf(os.Stderr, "[build] %v\n", err)
		os.Exit(1)
	}
}

func pct(a, b int) float64 {
	if b == 0 {
		return 0
	}
	return float64(a) * 100 / float64(b)
}

type kv struct {
	k string
	v int
}

func topN(m map[string]int, n int) []kv {
	list := make([]kv, 0, len(m))
	for k, v := range m {
		list = append(list, kv{k, v})
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].v != list[j].v {
			return list[i].v > list[j].v
		}
		return list[i].k < list[j].k
	})
	if len(list) > n {
		list = list[:n]
	}
	return list
}


var _ = unicode.IsLetter
