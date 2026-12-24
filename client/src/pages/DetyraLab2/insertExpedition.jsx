import React, { useState, useEffect } from 'react';

const InsertExpedition = () => {
  const [explorers, setExplorers] = useState([]);
  const [selectedExplorer, setSelectedExplorer] = useState('');
  const [destination, setDestination] = useState('');
  const [crewSize, setCrewSize] = useState('');

  useEffect(() => {
    const fetchExplorers = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/explorers');
        const data = await response.json();
        setExplorers(data);
      } catch (error) {
        console.error('Error fetching explorers:', error);
      }
    };

    fetchExplorers();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const expeditionData = {
      Destination: destination,
      CrewSize: crewSize,
      ExplorerId: selectedExplorer
    };

    try {
      const response = await fetch('http://localhost:5000/api/expeditions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(expeditionData)
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      console.log('Expedition added successfully:', result);
    } catch (error) {
      console.error('There was a problem with the fetch operation:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label>
          Explorer:
          <select value={selectedExplorer} onChange={(e) => setSelectedExplorer(e.target.value)} required>
            <option value="" disabled>Select an Explorer</option>
            {explorers.map((explorer) => (
              <option key={explorer.id} value={explorer.id}>
                {explorer.Name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <label>
          Destination:
          <input type="text" value={destination} onChange={(e) => setDestination(e.target.value)} required />
        </label>
      </div>
      <div>
        <label>
          Crew Size:
          <input type="text" value={crewSize} onChange={(e) => setCrewSize(e.target.value)} required />
        </label>
      </div>
      <button type="submit">Insert Expedition</button>
    </form>
  );
};

export default InsertExpedition;
