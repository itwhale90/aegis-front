extends RefCounted

# All positions are in the service strip's local frame. Positive Z points
# away from the playable edge. Silhouettes get taller only in the distance.
var origin:Vector3
var frame:Basis

func piece(yard,p:Vector3,size:Vector3,tint:String,light:=false,pitch:=0.0):
	yard.box(origin+frame*p,size,tint,light,frame.get_euler().y,pitch)

func build(yard,sx:float,sy:float):
	yard.box(Vector3(0,-1.88,0),Vector3(2*sx+112,1,2*sy+112),"1b242d")
	for side in 4:
		var span:float=sx if side%2==0 else sy
		var depth:float=sy if side%2==0 else sx
		frame=Basis(Vector3.UP,side*PI*.5)
		origin=frame*Vector3(0,0,depth)
		# Flush coping, low service walk, then a recessed pipe trench.
		piece(yard,Vector3(0,-.72,.53),Vector3(span*2,1.32,1.06),"4d5357")
		piece(yard,Vector3(0,-.07,.17),Vector3(span*2,.16,.24),"202931")
		piece(yard,Vector3(0,-.85,5.48),Vector3(span*2+8,1.1,2.4),"353f48")
		for k in 3:
			var z:=1.62+.93*k
			yard.pipe(origin+frame*Vector3(0,-.64,z),frame.x,span*2+2*z,.39,["835e49","657783","807166"][k])
			for j in [-3,-1,1,3]:
				yard.pipe(origin+frame*Vector3(j*span*.24,-.64,z),frame.x,.22,.46,"354149")
		for i in range(-5,6):
			var x:=i*(span-1.0)/5.0
			piece(yard,Vector3(x,-.79,2.66),Vector3(.34,1.17,3.25),"202b35")
			piece(yard,Vector3(x,-.19,2.66),Vector3(.4,.08,3.25),"59616a")
			piece(yard,Vector3(x,.12,.68),Vector3(.8,.38,.48),"222c35")
			piece(yard,Vector3(x,.34,.68),Vector3(.52,.09,.21),"ffae49",true)
			if i%2==0:
				piece(yard,Vector3(x,-.2,5.47),Vector3(2.63,.25,2.04),"222c36")
				for r in 2:
					piece(yard,Vector3(x-.65+r*1.3,-.05,5.47),Vector3(.9,.09,1.86),"454f59")
		# Rolling mills with clerestory lights and roof vents.
		for i in range(-3,4):
			var x:=i*9.8
			var h:=2.7+((i+4)*7+side*3)%5*.49
			piece(yard,Vector3(x,h*.5-1.4,11),Vector3(9.4,h,7.7),"293742")
			piece(yard,Vector3(x,h-1.32,11),Vector3(9.6,.24,7.98),"49545c")
			piece(yard,Vector3(x,h-1.11,10),Vector3(6,.26,2.58),"26303a")
			piece(yard,Vector3(x,h-.96,10),Vector3(4.9,.09,1.78),"424b50")
			piece(yard,Vector3(x,h-.91,9.28),Vector3(4.3,.05,.19),"d48340",true)
			for j in [-1,1]:
				piece(yard,Vector3(x+j*2.8,h-1.8,7.11),Vector3(2.48,.21,.12),"cf7635",true)
				piece(yard,Vector3(x+j*3.84,h*.5-1.27,7.02),Vector3(.31,h,.42),"17242e")
		for j in 2:
			var x:=span*.47+j*2.6
			var h:=6.4+j*1.36
			yard.pipe(origin+frame*Vector3(x,h*.5,15.1),Vector3.UP,h,.88,"65534b")
			for level in [.55,.89,1.0]:
				piece(yard,Vector3(x,h*level,15.1),Vector3(1.65,.37,1.65),"895139" if level<1.0 else "1a232b")
			piece(yard,Vector3(x,h+.23,15.1),Vector3(.95,.1,.95),"fb7131",true)
		# Twin-legged overhead crane and suspended ladle.
		var cx:float=-span*.55
		for j in [-1,1]:
			piece(yard,Vector3(cx+j*5.6,2.3,9.6),Vector3(.76,6.9,.8),"a46732")
			piece(yard,Vector3(cx+j*5.6,3.53,10.8),Vector3(.32,4.8,.36),"8e572a",false,-.53)
		piece(yard,Vector3(cx,5.7,9.6),Vector3(14,.83,1.25),"be7835")
		piece(yard,Vector3(cx,5.49,8.95),Vector3(13.8,.16,.1),"382c22")
		piece(yard,Vector3(cx+1,5.16,9.12),Vector3(2.01,.6,1.66),"303d48")
		for j in [-1,1]:
			piece(yard,Vector3(cx+1+j*.6,4.14,8.52),Vector3(.083,1.82,.083),"151f27")
		yard.pipe(origin+frame*Vector3(cx+1,2.87,8.52),Vector3.UP,1.23,1.04,"925039")
		for j in 8:piece(yard,Vector3(cx-5.6+j*1.6,5.7,8.94),Vector3(.19,1.14,.16),"4e372c")
		piece(yard,Vector3(cx+1,3.5,8.52),Vector3(1.5,.08,1.21),"ff8429",true)
	yard.flush(yard.backdrop)
