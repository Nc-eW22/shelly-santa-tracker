// ⚡ SPARK_LABS — Santa Tracker · Sim v1.0.0
// Status: DEMO · Project: My Smart Home
// Device: Shelly Pill (Gen3, FW 2.2.0+) · Controls: none (compute only)
// Source: github.com/Nc-eW22/shelly-santa-tracker · Session: 2026-12-21

// No network, no components: the Display asks via Script.Eval.
// Time comes in as an argument, so the same time always gives the same place.

let CONFIG = {
  DELIVER_FRACTION: 0.3, // part of each leg spent delivering
  DELIVER_MAX_MS: 180000,
  NEARBY_MS: 1800000,    // "Nearby" when this close to home
  HERE_MS: 180000        // "Here!" lasts at least this long, so it is seen
};

// ROUTE data: from Google Santa Tracker (santatracker.google.com), every
// stop, with our funny places added. It is not covered by this repo's
// MIT licence. Not affiliated with or endorsed by Google.
// <route>
let ROUTE = "##%1#'=`###,$uY#*R###2$ux'H5###8$hz'39#&#>$9w':y#&#C$4u'A0#&#E$.Z'C4#'#G$#S'J-#'#I$#O#+D#'#J#u`#BG#(#K#x]#,0#(#L#t@'Hq#(#M#su'I5#)#P#pQ#(A#)#S#_('E4#5#V#]}'F>#5#Y#[-'GU#5#`#Y.'E5#A#c#V]'Bn#F#m#0Q'<6#F#y#T{'>H#F#|#o:';x#F$$#vi'<e#F$,#}R'4e#H$2$$#'1<#H$5$,F'<M#H$8$4f'2k#H$>$a#')^#H$D$dy'.{#H$K$p3'*V#I$R$ef&},#J$V$d5&qc#K$Z$]w&pW#S$a$K,&{}#S$e$HS&{%#T$j$=u'$y#T$m$;{'#o#T$o$7Y&wM#T$r$*0'*V#U$u$%S'&@#W$x#}M'&T#[$z#u5'${#`$}#rY'&/#f%%#pQ'(i#h%(#iN'-&$:%+#bD'+$$z%-#ah'*_%&%/#`l'(c%+%0#`}'&g%H%1#]}'$)%g%4#WC'&c%j%7#a4&x#%{%:#m`&rh%|%<#z&&o`%}%=#z1&oE&$%?$#O&iQ&&%A$(u&lI&+%E$51&sI&+%I$J0&ks&/%M$RG&nw&B%Q$T)&mE'I%T$Su&tq'^%W$T=&x0'a%Y$TE&y1(6%]$T^&y5)M%`$W.&xQ)T%e$[H&zD)X%k$Vg&k+,c%q$XB&ia,d%x$rx&n2,g&$$h+&Pu,o&+$c9&Sl,o&2$ZF&Y1,z&6$YA&_B.d&:$S(&V(.d&=$Mo&SF/o&@$Ob&d|34&D$LD&ZO3_&H$El&[q3_&L$Hs&e)5o&N$?7&d#5s&P$=5&dH6.&R$8L&g_6g&T$2B&]F6g&V$0T&[*6i&Y$#D&^%6u&^#t'&en6u&a#a+&`|6v&d#dO&^f75&g#|H&RI75&j$&,&Se8N&m$)a&QH8N&p$.R&PC9$&s$0O&M}9L&v$9v&D%9M&{$<9&L^;#'&$;x&PG;2',$8|&SU=['0$@z&O$=_'4$DD&RZ=r'8$H^&O:>K'?$My&B<>M'F$^c&>C>b'M$l7&D6>o'S${&&?%>p'U${.&<h>q'W$k*&.T?%'Y$fq&,H?5'[$]^&/r?A'^$Wo&)I?['`$KR&@Y?]'b$L+&=X?]'d$LA&:@?`'f$F*&?3A&'h$GB&ALA''j$Ar&J{A*'l$?e&GsAg'n$$p&-MAg'p$0U&.CAl's$3c&6/Am'v$>6&/%An'y$B/&-zCf'|$K4&3dCf($$Ln&2lCl(&$No&3hCm()$H_&'NG{(.$RM&.3H7(2$SF&)tHa(5$W3%xjHw(8$[5&$@Hx(;$eq%wXH{(@$o-%o3I&(E$i-%ofI6(J$[D%imID(O$Yu%oHIS(T$Y[%iLIq(W$W,%ecJF(Y$T`%q/Jx(]$M]%m?Jy(_$J%%p0Jy(a$I,%q:J}(c$H3%tKK*(i$F*%z0K+(p$'q%uZK,(u#pk%u[K0(w#q@%x-K0({#<#%rtK0)##SJ%qUK0)%#S3%b1K0)'#l5%l6K1))#s#%llKC)+#yl%j:KE)-#{#%h'KF)/$&7%chKK)1$(P%d*Kd)3$.v%igKd)5$-B%[5Kv)7$+V%`uLl)9$5l%dNLm);$:,%g^Lm)=$<+%hvLm)?$>%%c:Lu)A$?h%g>Lv)D$R%%i@O#)N$bN%d/O#)U$kz%alO3)]$pY%XbO6)_$wx%SeO7)a%)v%HFO?)c$pq%RdOG)k$nq%TaOH)p$m<%QjOR)s$k#%QVOX)u$h:%YKOX)w$a_%Y1Og)y$b9%W(Op){$a{%Q7Ot)}$_D%T#P2*$$]K%PvP2*&$Z1%POP2*($WW%T8P3*+$ZV%W5RG*1$U=%X?RG*7$T*%]*RJ*9$R_%_KRe*;$R8%`?Rz*=$P[%`,S**?$P?%_1S@*D$Oa%X9S@*J$;[%[=SE*P$2F%Z.SK*T$*m%XKSU*V$);%W[SZ*X$)h%SlS]*]$#N%WpS_*_#{=%]kSb*a#t*%ScSb*d#l]%SkSk*g#jt%V2T,*i#ji%YYT-*k#k0%[5T=*m#gI%UTTC*o#b?%KMTr*q#no%G5Tr*s$#5%EcU=*u$'c%D3U=*w$-3%B7U=*y$3G%M{U>*{$1O%AjUP*}$12%@hUR+$$-D%>NUU+&$42%:jVv+($7)%?@W#+*$:N%GdW,+,$?s%?sW.+.$K(%G%W0+0$U*%<=W2+2$Uu%B?W;+4$U'%FnW;+6$WC%EpWU+8$Z0%F|WU+:$[U%DrWv+<$[U%DoWv+>$^r%DsWv+@$`N%DdWv+B$^C%I<Wy+D$]0%LGW}+F$Zw%M%X'+H$_i%MeX'+J$_f%J,X*+L$a2%G.X.+N$bJ%KMX.+P$cP%J$X<+R$e_%G%XL+T$ep%L0XX+W$c.%EPXd+Z$bE%AWXd+^$b<%@8Xd+c$dy%C?Xe+h$hC%EuYi+k$iQ%B,Z&+n$kr%D{Z5+q$ow%K)Zh+s$t5%G;Zi+u$tN%BUZm+y$h4%<JZw+}$fv%;sZw,%$d=%9Z]V,*$e.%=m]W,/$^Y%?:]X,5$];%8h]X,<$Z}%9H^*,@$Yv%2t_',D$VT%0C_1,H$P$%,0_9,L$?M%*A_:,P$?]%3__:,R$:[%4F_:,S$:g%5?_<,T$7k%8q_=,V$3m%8D_=,X$33%6j_u,[$3P%1'_w,_$4j%,N_w,a$5p%)z_z,d$9W%)A_{,g$:3%%b`%,j$;8%$z`%,o$;y%$L`*,s$=F%#g`m,|$L]%$y`s-)$X$%,pa'-0$^)%3ha0-4$^K%8Za<-8$d'%5@a=-<$g7%6qcg-A$gC%2[ck-B$i/%2Act-C$iB%3ac}-F$l2%3Ld(-I$j2%2$d)-K$i;%0(d7-M$j`%0Hd;-O$hV%-/d;-Q$v|$}ud;-_$Wg$rVd;-d$=U$vjd;-m#Jc$iJd;-v#MH$ONd;-y#J-$E-d<-|#Kx$B6d=.'#aT$P0f:.,#a9$RWfM..#e0$I`fM.0#mo$^3ib.3#nU$a}kT.6$2M$VskV.8$3P$S`kY.:$4U$PFkY.=$8K$M&kZ.?$:F$LFkZ.E$;[$L{kZ.G$<V$M8k[.I$;_$Nfk[.K$=2$MGk[.M$>$$Llk[.O$?'$LXk].Q$@)$L>k].S$AR$GSki.U$u?$WSki.W$dD$S2ki.]$ho$F_ki.`$aE$Jqkj.b$_]$JCkj.d$`>$GYkj.g$8`$F^kj.k$)T$N>l=.n#v`$R`lL.p#m8$R<lL.s#t9$Jlls.u#qT$C(lv.w#yE$@Flv.y#z[$;Hn*.{$*X$84n*.}$2.$>bo6/$$7H$89o6/&$AR$:Io7/($Dh$:Io7/*$AZ$@[oG/-$D<$?/oG//$AT$C>of/0$Ld$6|oh/1$Ld$6Woj/6$RP$38op/:$QJ$83or/<$Th$9[ox/>$WZ$6=oy/@$V6$<$o{/B$X8$;Ho{/D$X_$;sp)/F$Y1$=)p*/H$Yi$;op*/J$Yb$>ip*/L$Z=$>kq>/N$[H$@:q?/P$[,$Ahq@/R$])$B'qI/T$]i$AYqJ/V$_I$?_qK/Y$^P$BxqL/^$b$$AsqL/`$`Z$?3qy/b$`M$<tr*/d$to$Drr*/f$_0$<#r*/h$^R$8kri/j$aa$3>ri/l$]&$4err/n$[)$5,rs/r$YG$4js#/w$Y4$1;s./|$WC$0Js.0#$WP$1ds20&$U4$0Ws90($Ww$,jsd0/$P|$1,sg04$@K$/#sh08$>8$/4sh0;$;D$1Ssi0?$8&$3Wsn0F$,W$+?sn0J$<5$-ksp0N$=O$+?sq0U$N;$,wsw0[$Pu$,lsy0b$U)$(Esz0e$UZ$($s{0h$[^$+0s|0n$[S$/^tF0t$]n$/@tN0w$_K$-7tQ0z$_|$)EtS1#$eK$%)t]1&$b+$%Kt_1+$^F$%Rta11$ZB$%Ute17$X;$'1tf1?$U0$&Ctk1H$QI$%Lt}1O$IR#|Tu11S$Cz#y2uF1W$BX#}qw81Y#iq#rQw81[$FJ#qrw91^$Gc#wew91`$P>#ubwB1c$R*#wqwC1i$X1#wSwI1l$YM#w%wJ1o$Zu#v`wK1r$fe#m;wX1x$iO#muwc2#$gw#uNwc2*$wJ#hqwc2.${2#W3wc2/$uy#G<wc21$uZ#Nowc29$b*#mAwd2@$^K#jswf2E$ZD#kEwf2K$Z=#oawi2N$SB#qbwt2P$RD#o0wy2Q$R2#oNx#2W$Pm#pfx*2`$QC#inx=2f$Ro#h[xt2i$T'#k#xx2k$U/#l&x|2m$Vx#g-x|2o$V|#c|y-2q$Z*#d&y.2s$^y#c8y12u$`W#cby92w$bQ#czy<2z$bv#d(yE3$$dj#c2yM3)$iv#cZyM34$mF#T]yN38$r%#DKyR3>$sy#>1yR3C$u`#36yR3L$EH#9yyR3P$Di#;JyR3R$DO#<TyR3T$D-#==yT3U$/*#<*yU3V$Bs#>ayU3`%1#'=`yU";
let NAMES = "|0=North Pole|9=Bora Bora|11=Fiji|15=Hobbiton|48=Wagga Wagga|53=Humpty Doo|136=Batman|167=Rovaniemi|168=Longyearbyen|218=Valletta|244=Hell|256=Timbuktu|258=Ouagadougou|277=Llanfair PG|289=Ushuaia|309=Nuuk|331=Christmas|361=Santa Claus|376=Noel|380=Rudolph|404=Tuktoyaktuk|405=North Pole AK|411=Snowflake|412=Surprise|417=Zzyzx|423=Boring|436=Kiritimati|438=North Pole|";
// </route>

let REC = 10;            // characters per stop
let RAD = Math.PI / 180;
let homeKey = "";
let homeStop = 0;

// Pill (FW 2.2.0): Math.sin and Math.cos are badly wrong for negative
// angles, so only ever give them positive ones.
function sinx(x) {
  return x < 0 ? -Math.sin(-x) : Math.sin(x);
}

function cosx(x) {
  return Math.cos(Math.abs(x));
}

// The Pill has no Math.atan2, and its atan/asin are wrong near 1.
// Halving the angle twice keeps Math.atan in its accurate range.
function atanx(x) {
  x = x / (1 + Math.sqrt(1 + x * x));
  x = x / (1 + Math.sqrt(1 + x * x));
  return 4 * Math.atan(x);
}

function atan2x(y, x) {
  if (x > 0) return atanx(y / x);
  if (x < 0) return atanx(y / x) + (y < 0 ? -Math.PI : Math.PI);
  if (y === 0) return 0;
  return y < 0 ? -Math.PI / 2 : Math.PI / 2;
}

function distKm(la1, ln1, la2, ln2) {
  let a = sinx((la2 - la1) * RAD / 2);
  let b = sinx((ln2 - ln1) * RAD / 2);
  let h = a * a + cosx(la1 * RAD) * cosx(la2 * RAD) * b * b;
  h = Math.min(1, h);
  return 12742 * atan2x(Math.sqrt(h), Math.sqrt(1 - h));
}

// Seeded 0..1: no Math.random, so a reboot replays the same flight.
function rnd(seed) {
  let x = sinx(seed * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

// Point t (0..1) along the great circle from p to q.
function between(p, q, t) {
  let d = distKm(p[0], p[1], q[0], q[1]) / 6371;
  if (d < 0.000001) return [p[0], p[1]];
  let a = sinx((1 - t) * d) / sinx(d);
  let b = sinx(t * d) / sinx(d);
  let c1 = cosx(p[0] * RAD);
  let c2 = cosx(q[0] * RAD);
  let x = a * c1 * cosx(p[1] * RAD) + b * c2 * cosx(q[1] * RAD);
  let y = a * c1 * sinx(p[1] * RAD) + b * c2 * sinx(q[1] * RAD);
  let z = a * sinx(p[0] * RAD) + b * sinx(q[0] * RAD);
  return [atan2x(z, Math.sqrt(x * x + y * y)) / RAD, atan2x(y, x) / RAD];
}

function count() {
  return ROUTE.length / REC;
}

// Each character is one base-90 digit, its value being its place in DIGITS.
// Ten characters a stop keeps every stop within the Pill's memory.
// (charCodeAt returns 0 on the Pill, so look the character up instead.)
let DIGITS = "#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}";

function digit(i, at) {
  let p = i * REC + at;
  return DIGITS.indexOf(ROUTE.slice(p, p + 1));
}

function two(i, at) {
  return digit(i, at) * 90 + digit(i, at + 1);
}

function three(i, at) {
  return two(i, at) * 90 + digit(i, at + 2);
}

function timeAt(i) {
  return two(i, 0) * 60000;
}

function giftsAt(i) {
  return two(i, 8) * 1000000;
}

function latAt(i) {
  return three(i, 2) / 100 - 90;
}

function lngAt(i) {
  return three(i, 5) / 100 - 180;
}

function stopAt(i) {
  let k = "|" + i + "=";
  let a = NAMES.indexOf(k);
  let name = a < 0 ? 0 : NAMES.slice(a + k.length, NAMES.indexOf("|", a + k.length));
  return [latAt(i), lngAt(i), name];
}

// Nearest stop. A flat-map distance is enough to pick it, and saves the Pill
// hundreds of slow trig calls.
function findHomeStop(lat, lng) {
  let key = lat + "," + lng;
  if (key === homeKey) return homeStop;
  let squeeze = cosx(lat * RAD);
  let best = 1e9;
  // skip both North Pole ends
  for (let i = 1; i < count() - 1; i++) {
    let y = latAt(i) - lat;
    let x = Math.abs(lngAt(i) - lng);
    if (x > 180) x = 360 - x;
    x = x * squeeze;
    let d = x * x + y * y;
    if (d < best) {
      best = d;
      homeStop = i;
    }
  }
  homeKey = key;
  return homeStop;
}

// Last stop reached by time t.
function legAt(t) {
  let lo = 0;
  let hi = count() - 1;
  while (lo < hi) {
    let mid = Math.floor((lo + hi + 1) / 2);
    if (timeAt(mid) <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function holdMs(i) {
  if (i === 0 || i >= count() - 1) return 0;
  return Math.min(CONFIG.DELIVER_MAX_MS, CONFIG.DELIVER_FRACTION * (timeAt(i + 1) - timeAt(i)));
}

// Keys: s status, la/ln position, n name, i stop, f 0=stopped 1/2=1st/2nd half
// of a leg, d km to home, v km/h, g gifts, e ms to home (-1 = done)
function santaState(nowMs, takeoffMs, durationMs, homeLat, homeLng) {
  let last = count() - 1;
  let h = findHomeStop(homeLat, homeLng);
  let t = nowMs - takeoffMs;
  let eta = timeAt(h) - t;
  let status = "Grounded";
  let i = 0;
  let fly = 0;
  let speed = 0;
  let gifts = 0;
  let pos;

  if (t >= durationMs || t >= timeAt(last)) {
    status = "Finished";
    i = last;
    pos = stopAt(last);
    gifts = giftsAt(last);
  } else if (t < 0) {
    pos = stopAt(0);
  } else {
    i = legAt(t);
    let into = t - timeAt(i);
    let hold = holdMs(i);
    let from = stopAt(i);
    if (into < hold) {
      pos = from;
      let before = giftsAt(i - 1);
      gifts = Math.floor(before + (giftsAt(i) - before) * into / hold);
      let refuel = 20 + Math.floor(rnd(7) * 100);
      status = (i === refuel && i !== h) ? "Refuelling" : "Delivering";
    } else {
      let to = stopAt(i + 1);
      let flight = timeAt(i + 1) - timeAt(i) - hold;
      let part = (into - hold) / flight;
      pos = between(from, to, part);
      pos.push(0);
      fly = part < 0.5 ? 1 : 2;
      status = "Airborne";
      gifts = giftsAt(i);
      let burst = 0.8 + 0.4 * rnd(Math.floor(t / 60000));
      speed = Math.round(distKm(from[0], from[1], to[0], to[1]) / (flight / 3600000) * burst);
    }
    if (eta > 0 && eta <= CONFIG.NEARBY_MS) status = "Nearby";
    if (eta <= 0 && -eta < CONFIG.HERE_MS) {
      status = "Here!";
      i = h;
      pos = stopAt(h);
      fly = 0;
      speed = 0;
    }
  }

  // eta: counts down, 0 while here, -1 once done
  if (eta <= 0) eta = (-eta < CONFIG.HERE_MS) ? 0 : -1;

  return JSON.stringify({
    s: status,
    la: Math.round(pos[0] * 1000) / 1000,
    ln: Math.round(pos[1] * 1000) / 1000,
    n: pos[2] || "",
    i: i,
    f: fly,
    d: Math.round(distKm(pos[0], pos[1], homeLat, homeLng)),
    v: speed,
    g: gifts,
    e: Math.round(eta)
  });
}

console.log("Santa Sim ready:", count(), "stops");
