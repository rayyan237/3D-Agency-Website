import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

/* =========================================================================
   MODULE 1: NAVBAR CONTROLLER
   ========================================================================= */
class NavbarController {
  constructor() {
    this.navbar = document.getElementById('main-nav');
    this.hamburger = document.getElementById('hamburger');
    this.mobileMenu = document.getElementById('mobile-menu');
    this.lastScrollY = window.scrollY;

    this.bindEvents();
  }

  bindEvents() {
    if (this.hamburger) {
      this.hamburger.addEventListener('click', () => {
        this.hamburger.classList.toggle('active');
        this.mobileMenu.classList.toggle('active');
      });
    }

    if (this.mobileMenu) {
      const links = this.mobileMenu.querySelectorAll('span');
      links.forEach(link => {
        link.addEventListener('click', () => {
          this.hamburger.classList.remove('active');
          this.mobileMenu.classList.remove('active');
        });
      });
    }
  }

  update(currentScrollY) {
    if (this.mobileMenu && this.mobileMenu.classList.contains('active')) return;

    if (currentScrollY > this.lastScrollY && currentScrollY > 50) {
      this.navbar.classList.add('hidden');
    } else if (currentScrollY < this.lastScrollY) {
      this.navbar.classList.remove('hidden');
    }
    this.lastScrollY = currentScrollY;
  }
}

/* =========================================================================
   MODULE 2: TEXT & OVERLAP-VIDEO CONTROLLER
   ========================================================================= */
class ContentController {
  constructor() {
    this.cp1 = document.getElementById('cp-1');
    this.cp2 = document.getElementById('cp-2');
    this.cp3 = document.getElementById('cp-3');
    this.vidContainer = document.getElementById('video-container');
    this.videoElement = document.getElementById('agency-video');
    this.footer = document.getElementById('agency-footer');
    this.videoIsActive = false;
  }
  
  update(cameraProgress) {
    // 1. Text Checkpoints
    this.cp1.classList.toggle('active', cameraProgress >= 0.00 && cameraProgress <= 0.15);
    this.cp2.classList.toggle('active', cameraProgress >= 0.35 && cameraProgress <= 0.50);
    this.cp3.classList.toggle('active', cameraProgress >= 0.70 && cameraProgress <= 0.85);

    // 2. Video Fade In 
    if (cameraProgress >= 0.92 && !this.videoIsActive) {
      this.videoIsActive = true;
      this.vidContainer.style.visibility = 'visible';
      if(this.videoElement) this.videoElement.play().catch(()=>{});
    } else if (cameraProgress < 0.92 && this.videoIsActive) {
      this.videoIsActive = false;
      this.vidContainer.style.visibility = 'hidden';
      if(this.videoElement) this.videoElement.pause();
    }
    
    // Smoothly fade the video in just before the tunnel ends
    let videoOpacity = Math.max(0, Math.min((cameraProgress - 0.90) / 0.10, 1.0));
    this.vidContainer.style.opacity = videoOpacity;

    // 3. The Overlap Phase (Replaces the shrink)
    // The scene stays perfectly still at 1.00 for a long time. Once it hits 1.01, the footer slides up.
    if (cameraProgress > 1.00) {
      let slideAmount = Math.min((cameraProgress - 1.00) / 0.20, 1.0);
      
      // Footer slides from 100vh (bottom) up to 0vh (covering the screen)
      this.footer.style.transform = `translateY(${100 - (slideAmount * 100)}vh)`;
      this.footer.style.pointerEvents = slideAmount > 0.5 ? 'auto' : 'none';
      
      // Optional: Add a subtle parallax to the video so it moves up slightly as it gets covered
      let vidY = slideAmount * -20; 
      this.vidContainer.style.transform = `translateY(${vidY}vh)`;
      
    } else {
      this.footer.style.transform = `translateY(100vh)`;
      this.footer.style.pointerEvents = 'none';
      this.vidContainer.style.transform = `translateY(0vh)`;
    }
  }
}

/* =========================================================================
   MODULE 3: 3D TUNNEL ENGINE 
   ========================================================================= */
class TunnelScene {
  // ... Keep your constructor, initScene, buildTunnel, and addImmersiveParticles the exact same ...
  constructor() {
    this.wallColor = 0x0A192F; this.floorColor = 0x000000; this.gridColor = 0x366882; 
    this.lightColor = 0xA2C8DB; this.particleColor = 0x88B3C9; 
    this.initScene(); this.buildTunnel(); this.addImmersiveParticles();
  }
  
  initScene() {
    const container = document.getElementById('canvas-container');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.lightColor);
    this.scene.fog = new THREE.Fog(this.lightColor, 20, 140); 
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
    container.appendChild(this.renderer.domElement);
    const hemiLight = new THREE.HemisphereLight(0xA2C8DB, 0x000000, 0.7); 
    this.scene.add(hemiLight);
  }
  
  buildTunnel() {
    this.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5, 0, 15), new THREE.Vector3(25, 0, -40), new THREE.Vector3(35, 0, -95), new THREE.Vector3(-25, 0, -165), new THREE.Vector3(20, 0, -240)     
    ]);
    const endPos = this.curve.getPointAt(1.0);
    const exitLight = new THREE.PointLight(this.lightColor, 2.5, 200);
    exitLight.position.set(endPos.x, endPos.y, endPos.z);
    this.scene.add(exitLight);
    const R = 8, H = 7, wallSegments = 5, archSegments = 16, profile = [];
    for(let i = 0; i <= wallSegments; i++) profile.push({ x: R, y: -H + (H * i / wallSegments) });
    for(let i = 1; i <= archSegments; i++) profile.push({ x: R * Math.cos((i / archSegments) * Math.PI), y: R * Math.sin((i / archSegments) * Math.PI) });
    for(let i = 1; i <= wallSegments; i++) profile.push({ x: -R, y: 0 - (H * i / wallSegments) });
    const ptsCount = profile.length; const depthSteps = 280, vertices = []; 
    for(let i = 0; i <= depthSteps; i++) {
      const u = i / depthSteps, pos = this.curve.getPointAt(u), tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize(), trueUp = new THREE.Vector3().crossVectors(right, tangent).normalize();
      for(let j = 0; j < ptsCount; j++) {
        const vertex = new THREE.Vector3().copy(pos).add(right.clone().multiplyScalar(profile[j].x)).add(trueUp.clone().multiplyScalar(profile[j].y));
        vertices.push(vertex.x, vertex.y, vertex.z);
      }
    }
    const lineIndices = [], solidIndices = [], ringSpacing = 6; 
    for(let i = 0; i < depthSteps; i++) {
      for(let j = 0; j < ptsCount - 1; j++) {
        let current = i * ptsCount + j, nextInRing = current + 1, nextInDepth = (i + 1) * ptsCount + j, diagonal = nextInDepth + 1;
        lineIndices.push(current, nextInDepth);
        if (i % ringSpacing === 0) lineIndices.push(current, nextInRing);
        solidIndices.push(current, nextInRing, nextInDepth, nextInRing, diagonal, nextInDepth);
      }
      let lastPoint = i * ptsCount + (ptsCount - 1), lastPointNext = (i + 1) * ptsCount + (ptsCount - 1);
      lineIndices.push(lastPoint, lastPointNext);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const solidGeo = geometry.clone(); solidGeo.setIndex(solidIndices); solidGeo.computeVertexNormals(); 
    const pbrMaterial = new THREE.MeshStandardMaterial({ color: this.wallColor, roughness: 0.90, metalness: 0.10, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.scene.add(new THREE.Mesh(solidGeo, pbrMaterial));
    const linePositions = [];
    for (let i = 0; i < lineIndices.length; i++) { const idx = lineIndices[i] * 3; linePositions.push(vertices[idx], vertices[idx + 1], vertices[idx + 2]); }
    const lineGeo = new LineSegmentsGeometry(); lineGeo.setPositions(linePositions);
    this.lineMat = new LineMaterial({ color: this.gridColor, linewidth: 2, transparent: true, opacity: 0.8, resolution: new THREE.Vector2(window.innerWidth, window.innerHeight) });
    this.scene.add(new LineSegments2(lineGeo, this.lineMat));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: this.floorColor, roughness: 1.0, metalness: 0.0 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -H; this.scene.add(floor);
  }

  addImmersiveParticles() {
    const particleGeo = new THREE.BufferGeometry(), particlePos = [];
    for(let i = 0; i < 1500; i++) {
      const u = Math.random(), basePos = this.curve.getPointAt(u), offsetDist = Math.random() * 7, angle = Math.random() * Math.PI * 2;
      particlePos.push(basePos.x + Math.cos(angle) * offsetDist, basePos.y + (Math.random() * 12 - 6), basePos.z + Math.sin(angle) * offsetDist);
    }
    particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(particlePos, 3));
    this.particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({ color: this.particleColor, size: 0.06, transparent: true, opacity: 0.5 }));
    this.scene.add(this.particles);
  }

  render(cameraProgress) {
    // CLAMP THE CAMERA: It physically cannot move past 1.0, even when the video is shrinking.
    const safeCamProgress = Math.min(cameraProgress, 0.999);
    
    const camPos = this.curve.getPointAt(safeCamProgress);
    camPos.y = -3; 
    this.camera.position.copy(camPos);
    
    const targetLook = this.curve.getPointAt(Math.min(safeCamProgress + 0.025, 1.0));
    targetLook.y = -3; 
    this.camera.lookAt(targetLook);
    
    this.renderer.render(this.scene, this.camera);
  }
  
  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.lineMat) {
      this.lineMat.resolution.set(window.innerWidth, window.innerHeight);
    }
  }
}

/* =========================================================================
   MODULE 4: MAIN APPLICATION LOGIC 
   ========================================================================= */
class App {
  constructor() {
    this.navbar = new NavbarController();
    this.content = new ContentController();
    this.tunnel = new TunnelScene();
    
    this.targetProgress = 0;
    this.currentProgress = 0;

    // 1. Replace these inside your App class constructor
    this.keyframes = [
      { scroll: 0.00, scene: 0.00 },
      { scroll: 0.15, scene: 0.10 }, // Text 1
      { scroll: 0.25, scene: 0.35 }, 
      { scroll: 0.40, scene: 0.45 }, // Text 2
      { scroll: 0.55, scene: 0.70 }, 
      { scroll: 0.70, scene: 0.80 }, // Text 3
      { scroll: 0.80, scene: 1.00 }, // Tunnel ends perfectly
      { scroll: 0.98, scene: 1.00 }, // MEGA PAUSE: 18% of 800vh = ~1.5 physical screens of scrolling
      { scroll: 1.00, scene: 1.20 }  // The Footer Overlap slides up
    ];

    this.anchors = [
      0.00,   // Top
      0.10,   // Heading 1
      0.35,   // Heading 2
      0.70,   // Heading 3
      0.89,   // Snaps directly to the absolute center of the long Video Pause
      1.00    // Snaps safely to the Footer 
    ];
    
    this.scrollTimeout = null;
    this.userInteracted = false;
    this.scrollDirection = 1; 

    this.bindEvents();
    this.animate();
  }

  getMappedProgress(rawScroll) {
    for (let i = 0; i < this.keyframes.length - 1; i++) {
      let k1 = this.keyframes[i];
      let k2 = this.keyframes[i + 1];
      if (rawScroll >= k1.scroll && rawScroll <= k2.scroll) {
        let t = (rawScroll - k1.scroll) / (k2.scroll - k1.scroll);
        return k1.scene + t * (k2.scene - k1.scene);
      }
    }
    return rawScroll > 0.5 ? 1.20 : 0;
  }

  snapToIntent(currentRawProgress, maxScroll) {
    let targetAnchor = null;
    const intentBuffer = 0.02; 

    if (this.scrollDirection === 1) {
      targetAnchor = this.anchors.find(anchor => anchor > currentRawProgress + intentBuffer);
      if (targetAnchor === undefined) targetAnchor = this.anchors[this.anchors.length - 1];
    } else {
      const reversedAnchors = [...this.anchors].reverse();
      targetAnchor = reversedAnchors.find(anchor => anchor < currentRawProgress - intentBuffer);
      if (targetAnchor === undefined) targetAnchor = this.anchors[0];
    }

    if (targetAnchor !== null) {
      const targetY = targetAnchor * maxScroll;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }

  bindEvents() {
    let prevScrollY = window.scrollY;

    window.addEventListener('wheel', () => { this.userInteracted = true; }, { passive: true });
    window.addEventListener('touchstart', () => { this.userInteracted = true; }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if(['ArrowUp','ArrowDown','Space','PageUp','PageDown'].includes(e.code)) {
        this.userInteracted = true;
      }
    });

    window.addEventListener('scroll', () => {
      const currentScrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const rawProgress = maxScroll > 0 ? currentScrollY / maxScroll : 0;
      
      if (currentScrollY > prevScrollY) this.scrollDirection = 1; 
      else if (currentScrollY < prevScrollY) this.scrollDirection = -1; 
      prevScrollY = currentScrollY;

      this.targetProgress = this.getMappedProgress(rawProgress);
      this.navbar.update(currentScrollY);

      clearTimeout(this.scrollTimeout);
      
      if (this.userInteracted) {
        this.scrollTimeout = setTimeout(() => {
          this.userInteracted = false; 
          this.snapToIntent(rawProgress, maxScroll);
        }, 350); 
      }
    });

    window.addEventListener('resize', () => this.tunnel.resize());
  }

  // 2. Replace the animate function at the bottom of your App class
  animate() {
    requestAnimationFrame(() => this.animate());
    
    let diff = this.targetProgress - this.currentProgress;
    
    // --- THE BI-DIRECTIONAL BRAKES ---
    let currentSpeedLimit = 0.004; 

    if (
      (this.currentProgress >= 0.00 && this.currentProgress <= 0.18) || // Text 1 Brakes
      (this.currentProgress >= 0.32 && this.currentProgress <= 0.53) || // Text 2 Brakes
      (this.currentProgress >= 0.67 && this.currentProgress <= 0.82) || // Text 3 Brakes
      (this.currentProgress >= 0.90 && this.currentProgress <= 1.02)    // NEW: Video Brakes (Applies Forward AND Backward)
    ) {
      currentSpeedLimit = 0.0015; 
    }

    // This math limits the speed regardless of scroll direction
    if (Math.abs(diff) > currentSpeedLimit) {
      diff = Math.sign(diff) * currentSpeedLimit;
    } else {
      diff *= 0.04; 
    }

    this.currentProgress += diff;
    
    // Allow the timeline to extend to 1.20 for the footer slide
    const safeProgress = Math.max(0, Math.min(this.currentProgress, 1.20));
    
    this.content.update(safeProgress);
    this.tunnel.render(safeProgress);
    
    if (this.tunnel.particles) {
      this.tunnel.particles.rotation.y -= 0.0005;
    }
  }
}

const application = new App();