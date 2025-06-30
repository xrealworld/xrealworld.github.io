
var detector;

var video = document.getElementById('video');
var canvas = document.getElementById('output');
var ctx = canvas.getContext('2d');

ctx.strokeStyle = 'Red';
ctx.lineWidth = 2;

var overlayEl = document.getElementById('overlay');
if(overlayEl) {
	overlayEl.style.left = '200px';
	overlayEl.style.top = '10px';
}

const estimationConfig = {flipHorizontal: false};
//const estimationConfig = {flipHorizontal: true};

async function start() {

	const model = handPoseDetection.SupportedModels.MediaPipeHands;
	const detectorConfig = { runtime: 'mediapipe', solutionPath: 'https://cdn.jsdelivr.net/npm/@mediapipe/hands' };
	detector = await handPoseDetection.createDetector(model, detectorConfig);

	const videoConfig = {
      'audio': false,
      'video': {
        facingMode: 'user',
        width: window.innerWidth,
        height: window.innerHeight,
        frameRate: {
          ideal: 60,
        }
      }
    };

	const stream = await navigator.mediaDevices.getUserMedia(videoConfig);
	video.srcObject = stream;

    await new Promise((resolve) => {
      video.onloadedmetadata = () => {
        resolve(video);
      };
    });

    video.play();
	
	const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    
	// Must set below two lines, otherwise video element doesn't show.
    video.width = videoWidth;
    video.height = videoHeight;

    canvas.width = videoWidth;
    canvas.height = videoHeight;

    // Because the image from camera is mirrored, need to flip horizontally.
    ctx.translate(video.videoWidth, 0);
    ctx.scale(-1, 1);

	render();
}

function drawCtx() {
	ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
}

function clearCtx() {
	ctx.clearRect(0, 0, video.videoWidth, video.videoHeight);
}

var rightFingerCount = 0;
var rightCtrlToggle = false;
var rightThumbTipAnchor;
var rightThumbTipCurrent;
var rightIndexTipAnchor;
var rightIndexTipCurrent;

var leftFingerCount = 0;
var leftCtrlToggle = false;
var leftThumbTipAnchor;
var leftThumbTipCurrent;
var leftIndexTipAnchor;
var leftIndexTipCurrent;

var zoomAnchor;
var distanceAnchor;

var leftPinchCurrentDeltaX;
var leftPinchCurrentDeltaY;

async function render() {

	//drawCtx();
	clearCtx()
	
	try {
      var hands = await detector.estimateHands( video, estimationConfig );
	  processHands(hands);
    } catch (error) {
      alert(error);
	  console.log(error);
	  detector.dispose();
	  detector = null;
	}

	requestAnimationFrame(render);
};

function processHands(hands) {

    // Sort by right to left hands.
    hands.sort((hand1, hand2) => {
      if (hand1.handedness < hand2.handedness) return 1;
      if (hand1.handedness > hand2.handedness) return -1;
      return 0;
    });
	
	leftFingerCount = rightFingerCount = 0;
	rightIndexTipCurrent = leftIndexTipCurrent = undefined;

    for (let i = 0; i < hands.length; i++) {
		if (hands[i].keypoints != null) {
			debugHand(hands[i]);
			checkSign(hands[i]);
		}
    }
	
	if(hands.length > 1 && rightFingerCount < 2 && leftFingerCount > 1) {
		
		if(!rightCtrlToggle) {
			rightCtrlToggle = true;
			rightIndexTipAnchor = rightIndexTipCurrent;
		} else {
			if(rightIndexTipAnchor && rightIndexTipCurrent) {
				var deltaX = ~~(rightIndexTipAnchor.x - rightIndexTipCurrent.x);
				var deltaY = ~~(rightIndexTipAnchor.y - rightIndexTipCurrent.y);
				//console.log(`${deltaX}-${deltaY}`);
				
				var center = map.getCenter();
				var zoom = map.getZoom();
				var deltaFactor = Math.pow(10,zoom/2);
				//map.setCenter([center.lng-(deltaX/1000000), center.lat-(deltaY/1000000)]);
				try{
				map.setCenter([center.lng-(deltaX/deltaFactor), center.lat-(deltaY/deltaFactor)]);
				} catch(e){
					console.log(e);
				}
			} else {
				//console.log(`0-0`);
			}
		}
		
		//console.log(`rightCtrl-${rightCtrlToggle}-${leftFingerCount}-${rightFingerCount}`);
		
	} else {
		rightCtrlToggle = false;
	}
	
	if(hands.length > 1 && leftFingerCount < 2) {
		
		leftPinchCurrentDeltaX = leftThumbTipCurrent.x - leftIndexTipCurrent.x;
		leftPinchCurrentDeltaY = leftThumbTipCurrent.y - leftIndexTipCurrent.y;
		var distance = ~~(Math.sqrt((leftPinchCurrentDeltaX * leftPinchCurrentDeltaX) + (leftPinchCurrentDeltaY*leftPinchCurrentDeltaY) ) / 20);
		//console.log('pinch-distance:'+distance);
			
		if(!leftCtrlToggle) {
			leftCtrlToggle = true;
			zoomAnchor = map.getZoom();
			distanceAnchor = distance;
		} else {
			distanceCurrent = distance;
			var distanceDelta = distanceAnchor - distanceCurrent;
			console.log('distanceDelta:'+distanceDelta);
			
			try{
			map.setZoom(zoomAnchor - distanceDelta);
			} catch(e){
				console.log(e);
			}
		}
		
		//console.log(`leftCtrl-${leftCtrlToggle}-${leftFingerCount}-${rightFingerCount}`);
		
	} else {
		leftCtrlToggle = false;
	}
	

}

function checkSign(hand) {
    
	const keypoints = hand.keypoints;	
	var handedness = hand.handedness;
	//console.log('hand-'+handedness);
	
	var thumbDip = keypoints[3];
	var thumbTip = keypoints[4];
	var indexTip = keypoints[8];
	
	if(handedness === 'Left') {
		if(thumbDip.x < thumbTip.x) {
			leftFingerCount++;
		}  
		rightThumbTipCurrent = thumbTip;
		rightIndexTipCurrent = indexTip;
		
	} else {
		if(thumbDip.x > thumbTip.x) {
			rightFingerCount++;
		}
		leftThumbTipCurrent = thumbTip;
		leftIndexTipCurrent = indexTip;
	}
	
	for (let i = 8; i < keypoints.length; i = i+4) {
		
		var dip = keypoints[i-1];
		var tip = keypoints[i];
		
		if(tip.y <= dip.y) {
			if(handedness === 'Left') {
				leftFingerCount++;
			} else {
				rightFingerCount++
			}
		}
	}

}

function debugHand(hand) {
	ctx.fillStyle = hand.handedness === 'Left' ? 'Red' : 'Blue';
	var keypoints = hand.keypoints;
	
	for (let i = 0; i < keypoints.length; i++) {
		drawPoint(keypoints[i],3);
	}
}
	
function drawPoint(point, r) {
	let x = point.x - 2; 
	let y = point.y - 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
}

function drawText(text) {
	var textEl = document.querySelector("#text");
	if(textEl) textEl.innerHTML = text || '_';
}
